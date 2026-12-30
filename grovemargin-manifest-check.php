<?php
/**
 * Plugin Name: GroveMargin Manifest Check for WooCommerce
 * Description: Verify warehouse CSV lines, parcel splits and quantities before fulfillment.
 * Version: 1.0.0
 * Requires at least: 6.5
 * Requires PHP: 8.0
 * Requires Plugins: woocommerce
 * Author: Red Peak Software LLC
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: grovemargin-manifest-check
 *
 * @package GroveMarginManifestCheck
 */

namespace GroveMarginManifestCheck;

use Automattic\WooCommerce\Utilities\FeaturesUtil;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/includes/class-verifier.php';

const VERSION = '1.0.0';

add_action(
	'before_woocommerce_init',
	static function () {
		if ( class_exists( FeaturesUtil::class ) ) {
			FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
		}
	}
);

add_action(
	'admin_menu',
	static function () {
		$title = __( 'Manifest Check', 'grovemargin-manifest-check' );
		$page  = add_submenu_page( 'woocommerce', $title, $title, 'manage_woocommerce', 'grovemargin-manifest-check', __NAMESPACE__ . '\render' );
		if ( $page ) {
			add_action( 'load-' . $page, __NAMESPACE__ . '\enqueue' );
		}
	}
);

/**
 * Load local assets on the verifier screen only.
 */
function enqueue(): void {
	$base = plugin_dir_url( __FILE__ ) . 'assets/';
	wp_enqueue_style( 'grovemargin-manifest-check', $base . 'admin.css', array(), VERSION );
	wp_enqueue_script( 'grovemargin-manifest-engine', $base . 'verifier.js', array(), VERSION, true );
	wp_enqueue_script( 'grovemargin-manifest-check', $base . 'admin.js', array( 'grovemargin-manifest-engine', 'wp-i18n' ), VERSION, true );
	wp_set_script_translations( 'grovemargin-manifest-check', 'grovemargin-manifest-check' );
}

/**
 * Render a browser-only workbench. No request handler or persistent state.
 */
function render(): void {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( esc_html__( 'You cannot access this screen.', 'grovemargin-manifest-check' ) );
	}
	?>
	<div class="wrap">
		<div id="grovemargin-manifest-check" data-checkout-slot=""></div>
		<noscript><?php esc_html_e( 'Enable JavaScript to verify CSVs in this browser.', 'grovemargin-manifest-check' ); ?></noscript>
	</div>
	<?php
}

if ( defined( 'WP_CLI' ) && WP_CLI ) {
	/**
	 * Verify local, readable manifests without loading them into the media library.
	 *
	 * ## OPTIONS
	 *
	 * <export>
	 * : Path to a warehouse CSV.
	 *
	 * [<expected>]
	 * : Optional reference CSV from the same cutoff.
	 *
	 * @param array $args Local file paths.
	 */
	function verify_files( array $args ): void {
		$inputs = array();
		foreach ( $args as $path ) {
			$file = realpath( $path );
			if ( false === $file || ! is_file( $file ) || ! is_readable( $file ) ) {
				\WP_CLI::error( __( 'Cannot read a local CSV file.', 'grovemargin-manifest-check' ) );
			}
			// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Bounded read of a realpath-checked local CLI file.
			$data = file_get_contents( $file, false, null, 0, Csv::MAX_BYTES + 1 );
			if ( false === $data ) {
				\WP_CLI::error( __( 'CSV read failed.', 'grovemargin-manifest-check' ) );
			}
			$inputs[] = $data;
		}
		try {
			$result = Verifier::verify( ...$inputs );
			\WP_CLI::line( wp_json_encode( $result ) );
			if ( 'verified' !== $result['status'] ) {
				\WP_CLI::halt( 2 );
			}
		} catch ( \InvalidArgumentException $exception ) {
			\WP_CLI::error( $exception->getMessage() );
		}
	}
	\WP_CLI::add_command( 'grovemargin-manifest verify', __NAMESPACE__ . '\verify_files' );
}
