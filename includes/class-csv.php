<?php
/**
 * Strict, bounded CSV reader.
 *
 * @package GroveMarginManifestCheck
 */

namespace GroveMarginManifestCheck;

use InvalidArgumentException;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Maps input records to the fulfillment fields used by the verifier.
 */
final class Csv {
	public const MAX_BYTES = 2097152;

	private const COLUMNS = array(
		'order'   => array( 'order', 'orderid', 'ordernumber' ),
		'line'    => array( 'line', 'lineid', 'lineitemid', 'orderitemid' ),
		'sku'     => array( 'sku', 'itemsku', 'productsku' ),
		'qty'     => array( 'qty', 'quantity' ),
		'parcel'  => array( 'parcel', 'parcelid', 'package', 'packageid' ),
		'postal'  => array( 'postal', 'postcode', 'postalcode', 'zip', 'shippingpostcode', 'shippingpostalcode', 'shippingzip' ),
		'country' => array( 'country', 'countrycode', 'shippingcountry', 'shippingcountrycode' ),
		'status'  => array( 'status', 'linestatus' ),
	);

	/**
	 * Read a single UTF-8 input. Preserve leading zeros and logical record numbers.
	 *
	 * @param string $input CSV bytes.
	 * @param bool   $expected Whether this is a reference manifest.
	 * @return array
	 * @throws InvalidArgumentException For unreadable or ambiguous input.
	 */
	public static function read( string $input, bool $expected ): array {
		if ( strlen( $input ) > self::MAX_BYTES ) {
			throw new InvalidArgumentException( 'size' );
		}
		if ( ! preg_match( '//u', $input ) || preg_match( '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $input ) ) {
			throw new InvalidArgumentException( 'encoding' );
		}

		$columns = array();
		$rows    = array();
		$width   = 0;
		$number  = 0;
		foreach ( self::records( $input ) as $fields ) {
			++$number;
			if ( 1 === $number ) {
				$width = count( $fields );
				foreach ( $fields as $index => $label ) {
					$name = strtr( str_replace( array( ' ', '-', '_' ), '', $label ), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz' );
					foreach ( self::COLUMNS as $key => $aliases ) {
						if ( in_array( $name, $aliases, true ) ) {
							if ( isset( $columns[ $key ] ) ) {
								throw new InvalidArgumentException( 'ambiguous' );
							}
							$columns[ $key ] = $index;
						}
					}
				}
				if ( ! isset( $columns['order'], $columns['sku'], $columns['qty'] ) ) {
					throw new InvalidArgumentException( 'header' );
				}
				continue;
			}
			if ( 1 === count( $fields ) && '' === $fields[0] ) {
				continue;
			}
			if ( count( $fields ) !== $width ) {
				throw new InvalidArgumentException( 'width' );
			}
			if ( count( $rows ) >= 5000 ) {
				throw new InvalidArgumentException( 'limit' );
			}
			$row = array( 'row' => $number );
			foreach ( self::COLUMNS as $key => $aliases ) {
				$value = isset( $columns[ $key ] ) ? $fields[ $columns[ $key ] ] : '';
				if ( strlen( $value ) > 256 || strpbrk( $value, "\n\t" ) !== false ) {
					throw new InvalidArgumentException( 'field' );
				}
				$row[ $key ] = preg_match( '/^[\p{Z}\x{FEFF}\x{200B}]+$/uD', $value ) ? '' : $value;
			}
			if ( $expected && ! preg_match( '/^(?:active|cancelled|canceled)?$/iD', $row['status'] ) ) {
				throw new InvalidArgumentException( 'status' );
			}
			$row['canceled'] = $expected && 'c' === strtolower( substr( $row['status'], 0, 1 ) );
			unset( $row['status'] );
			$rows[] = $row;
		}
		if ( ! $rows ) {
			throw new InvalidArgumentException( 'empty' );
		}
		return $rows;
	}

	/**
	 * Tokenize quoted fields without PHP's legacy backslash escape behavior.
	 *
	 * @param string $input Valid UTF-8.
	 * @return \Generator
	 * @throws InvalidArgumentException For invalid CSV syntax.
	 */
	private static function records( string $input ): \Generator {
		$input  = str_replace( array( "\r\n", "\r" ), "\n", preg_replace( '/^\xEF\xBB\xBF/', '', $input ) ) . "\n";
		$length = strlen( $input );
		$fields = array();
		$field  = '';
		$quoted = false;
		$closed = false;

		for ( $i = 0; $i < $length; ++$i ) {
			$char = $input[ $i ];
			if ( $quoted ) {
				if ( '"' !== $char ) {
					$field .= $char;
				} elseif ( '"' === $input[ $i + 1 ] ) {
					$field .= '"';
					++$i;
				} else {
					$quoted = false;
					$closed = true;
				}
			} elseif ( ',' === $char || "\n" === $char ) {
				$fields[] = trim( $field, " \t" );
				$field    = '';
				$closed   = false;
				if ( count( $fields ) > 64 ) {
					throw new InvalidArgumentException( 'columns' );
				}
				if ( "\n" === $char ) {
					yield $fields;
					$fields = array();
				}
			} elseif ( $closed || ( '"' === $char && '' !== $field ) ) {
				throw new InvalidArgumentException( 'quote' );
			} elseif ( '"' === $char ) {
				$quoted = true;
			} else {
				$field .= $char;
			}
		}
		if ( $quoted ) {
			throw new InvalidArgumentException( 'quote' );
		}
	}
}
