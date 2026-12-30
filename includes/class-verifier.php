<?php
/**
 * Read-only verification for warehouse manifests.
 *
 * @package GroveMarginManifestCheck
 */

namespace GroveMarginManifestCheck;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/class-csv.php';

/**
 * Deterministic comparison. No WooCommerce or WordPress runtime required.
 */
final class Verifier {
	/**
	 * Use length-delimited tuples so punctuation and numeric-looking IDs survive.
	 *
	 * @param string ...$parts Key fields.
	 * @return string
	 */
	private static function key( string ...$parts ): string {
		$result = '';
		foreach ( $parts as $part ) {
			$result .= strlen( $part ) . ':' . $part;
		}
		return $result;
	}

	/**
	 * Identify an allocation. An empty result cannot be used to reconcile.
	 *
	 * @param array $row Parsed row.
	 * @return string
	 */
	private static function identity( array $row ): string {
		if ( '' === $row['order'] || '' === $row['line'] || '' === $row['parcel'] ) {
			return '';
		}
		return self::key( $row['order'], $row['line'], $row['parcel'] );
	}

	/**
	 * Only whole units of stock are supported.
	 *
	 * @param string $qty Original quantity.
	 * @return bool
	 */
	private static function valid( string $qty ): bool {
		return (bool) preg_match( '/^[1-9][0-9]{0,8}$/D', $qty );
	}

	/**
	 * Restrict evidence to operational fields. Shipping data stays in memory.
	 *
	 * @param string $code Finding type.
	 * @param array  $row Allocation.
	 * @param array  $actual Export record numbers.
	 * @param array  $expected Reference record numbers.
	 * @param array  $values Compared quantities or SKUs.
	 * @return array
	 */
	private static function evidence( string $code, array $row, array $actual, array $expected = array(), array $values = array() ): array {
		return array(
			'code'     => $code,
			'order'    => $row['order'],
			'line'     => $row['line'],
			'sku'      => $row['sku'],
			'parcel'   => $row['parcel'],
			'rows'     => $actual,
			'expected' => $expected,
			'values'   => $values,
		);
	}

	/**
	 * Compare the supplied CSVs. No normalization of IDs, merging or writes.
	 *
	 * @param string      $csv Export file bytes.
	 * @param string|null $manifest Optional expected file bytes for the same cutoff.
	 * @return array
	 * @throws \InvalidArgumentException On malformed input, with a short error code.
	 */
	public static function verify( string $csv, ?string $manifest = null ): array {
		$rows      = Csv::read( $csv, false );
		$reference = null === $manifest ? array() : Csv::read( $manifest, true );
		$issues    = array();
		$expected  = array();
		$actual    = array();
		$groups    = array();
		$seen      = array();
		$lines     = array();
		$orders    = array();
		$splits    = array();
		$unknown   = false;
		$canceled  = 0;
		$matched   = 0;

		foreach ( $reference as $row ) {
			$key = self::identity( $row );
			if ( '' === $key || '' === $row['sku'] || ( ! $row['canceled'] && ! self::valid( $row['qty'] ) ) ) {
				$unknown  = true;
				$issues[] = self::evidence( 'invalid_expected', $row, array(), array( $row['row'] ) );
			} elseif ( isset( $expected[ $key ] ) ) {
				$unknown  = true;
				$issues[] = self::evidence( 'repeated_expected', $row, array(), array( $expected[ $key ]['row'], $row['row'] ) );
			} else {
				$expected[ $key ] = $row;
				if ( $row['canceled'] ) {
					++$canceled;
				}
			}
		}
		foreach ( $rows as $row ) {
			$key = self::identity( $row );
			$num = $row['row'];
			if ( '' !== $row['order'] ) {
				$orders[ $row['order'] ] = true;
			}
			if ( '' === $key ) {
				$unknown  = true;
				$issues[] = self::evidence( 'missing_key', $row, array( $num ) );
				// Fallback groups diagnose repeats only. They never prove a match.
				if ( '' !== $row['order'] && '' !== $row['sku'] ) {
					$key = '?' . self::key( $row['order'], $row['line'], $row['sku'], $row['parcel'] );
				}
			} else {
				$actual[ $key ][] = $num;
				if ( '' !== $row['sku'] && self::valid( $row['qty'] ) ) {
					$line                     = self::key( $row['order'], $row['line'], $row['sku'] );
					$lines[ $line ][ $key ] ??= $row;
				}
			}
			foreach ( array( 'sku', 'postal', 'country' ) as $field ) {
				if ( '' === $row[ $field ] ) {
					$issues[] = self::evidence( 'missing_' . $field, $row, array( $num ) );
				}
			}
			if ( ! self::valid( $row['qty'] ) ) {
				$issues[] = self::evidence( '0' === $row['qty'] ? 'zero_qty' : 'invalid_qty', $row, array( $num ) );
			}

			if ( '' === $key ) {
				continue;
			}
			$signature = self::key( $key, $row['sku'], $row['qty'], $row['postal'], $row['country'] );
			if ( isset( $seen[ $signature ] ) ) {
				$issues[] = self::evidence( 'duplicate', $row, array( $seen[ $signature ], $num ) );
				continue;
			}
			$seen[ $signature ] = $num;
			$first              = $groups[ $key ] ?? null;
			if ( $first ) {
				$values = array();
				if ( $first['sku'] !== $row['sku'] ) {
					$code   = 'sku_conflict';
					$values = array( $first['sku'], $row['sku'] );
				} elseif ( $first['qty'] !== $row['qty'] ) {
					$code   = 'qty_conflict';
					$values = array( $first['qty'], $row['qty'] );
				} else {
					$code = 'shipping_conflict';
				}
				$issues[] = self::evidence( $code, $row, array( $first['row'], $num ), array(), $values );
			} else {
				$groups[ $key ] = $row;
			}
		}

		foreach ( $lines as $parcels ) {
			if ( count( $parcels ) > 1 ) {
				$splits[] = self::evidence( 'split', reset( $parcels ), array_column( $parcels, 'row' ), array(), array_column( $parcels, 'parcel' ) );
			}
		}

		// Incomplete keys can hide a match. Do not claim that a line is missing.
		$usable = $reference && ! $unknown;
		if ( $usable ) {
			foreach ( $expected as $key => $target ) {
				$refs = array( $target['row'] );
				$hits = $actual[ $key ] ?? array();
				if ( $target['canceled'] ) {
					if ( $hits ) {
						$issues[] = self::evidence( 'canceled_present', $target, $hits, $refs );
					}
				} elseif ( ! $hits ) {
					$issues[] = self::evidence( 'missing_line', $target, array(), $refs );
				} else {
					$found = $groups[ $key ];
					if ( $target['sku'] !== $found['sku'] ) {
						$issues[] = self::evidence( 'wrong_sku', $target, $hits, $refs, array( $target['sku'], $found['sku'] ) );
					} elseif ( $target['qty'] !== $found['qty'] ) {
						$issues[] = self::evidence( 'wrong_qty', $target, $hits, $refs, array( $target['qty'], $found['qty'] ) );
					} elseif ( 1 === count( $hits ) ) {
						++$matched;
					}
				}
			}
			foreach ( $actual as $key => $hits ) {
				if ( ! isset( $expected[ $key ] ) ) {
					$issues[] = self::evidence( 'unexpected', $groups[ $key ], $hits );
				}
			}
		}
		$status = $issues ? 'hold' : 'verified';
		if ( $unknown || ( ! $reference && ! $issues ) ) {
			$status = 'cannot_verify';
		}
		return array(
			'version'  => 1,
			'status'   => $status,
			'coverage' => $usable ? 'compared' : 'cannot_verify',
			'sha256'   => hash( 'sha256', $csv ),
			'manifest' => null === $manifest ? null : hash( 'sha256', $manifest ),
			'rows'     => count( $rows ),
			'orders'   => count( $orders ),
			'expected' => $usable ? count( $expected ) - $canceled : null,
			'matched'  => $usable ? $matched : null,
			'canceled' => $usable ? $canceled : null,
			'issues'   => $issues,
			'splits'   => $splits,
		);
	}
}
