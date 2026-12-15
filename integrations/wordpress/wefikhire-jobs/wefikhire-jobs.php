<?php
/**
 * Plugin Name:       wefikHire Jobs
 * Description:       Show your company's open jobs from wefikHire on any page with the [wefikhire_jobs] shortcode.
 * Version:           1.0.0
 * Requires at least: 6.3
 * Requires PHP:      7.4
 * Author:            WEFIK
 * Author URI:        https://www.wefik.in
 * License:           GPL-2.0-or-later
 * Text Domain:       wefikhire-jobs
 *
 * The plugin is a thin wrapper around the wefikHire embed widget (public/embed/v1/widget.js in the
 * main repository). It prints the widget's placeholder and loads the widget script from the wefikHire
 * site. Jobs are fetched by the visitor's browser, so nothing is stored in WordPress except two settings.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const WEFIKHIRE_JOBS_OPTION = 'wefikhire_jobs_settings';

/** Saved settings with defaults: the wefikHire site address and the company's address name. */
function wefikhire_jobs_settings() {
	return wp_parse_args(
		get_option( WEFIKHIRE_JOBS_OPTION, array() ),
		array(
			'site_url' => '',
			'company'  => '',
		)
	);
}

/**
 * [wefikhire_jobs]
 * [wefikhire_jobs company="your-company" layout="grid" theme="dark" accent="#3f5c10"]
 */
function wefikhire_jobs_shortcode( $atts ) {
	$settings = wefikhire_jobs_settings();
	$atts     = shortcode_atts(
		array(
			'company' => $settings['company'],
			'layout'  => 'list',
			'theme'   => 'light',
			'accent'  => '',
		),
		$atts,
		'wefikhire_jobs'
	);

	$company = sanitize_title( $atts['company'] );
	if ( '' === $settings['site_url'] || '' === $company ) {
		// Visitors see nothing; only someone who can fix the settings sees the hint.
		if ( ! current_user_can( 'manage_options' ) ) {
			return '';
		}
		return '<p><em>' . esc_html__( 'wefikHire Jobs: add your wefikHire address and company under Settings → wefikHire Jobs.', 'wefikhire-jobs' ) . '</em></p>';
	}

	wp_enqueue_script(
		'wefikhire-jobs-widget',
		trailingslashit( $settings['site_url'] ) . 'embed/v1/widget.js',
		array(),
		null, // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion -- the wefikHire site controls caching.
		array(
			'strategy'  => 'defer',
			'in_footer' => true,
		)
	);

	$layout = 'grid' === $atts['layout'] ? 'grid' : 'list';
	$theme  = in_array( $atts['theme'], array( 'light', 'dark', 'auto' ), true ) ? $atts['theme'] : 'light';
	$accent = sanitize_hex_color( $atts['accent'] );

	return sprintf(
		'<div data-hiring-board data-company="%1$s" data-layout="%2$s" data-theme="%3$s"%4$s></div>',
		esc_attr( $company ),
		esc_attr( $layout ),
		esc_attr( $theme ),
		$accent ? ' data-accent="' . esc_attr( $accent ) . '"' : ''
	);
}
add_shortcode( 'wefikhire_jobs', 'wefikhire_jobs_shortcode' );

/** Keep only a clean http(s) address and a clean company name. */
function wefikhire_jobs_sanitize( $input ) {
	$input = is_array( $input ) ? $input : array();
	return array(
		'site_url' => isset( $input['site_url'] ) ? esc_url_raw( trim( $input['site_url'] ), array( 'https', 'http' ) ) : '',
		'company'  => isset( $input['company'] ) ? sanitize_title( $input['company'] ) : '',
	);
}

function wefikhire_jobs_register_settings() {
	register_setting(
		'wefikhire_jobs',
		WEFIKHIRE_JOBS_OPTION,
		array(
			'type'              => 'array',
			'sanitize_callback' => 'wefikhire_jobs_sanitize',
			'default'           => array(),
		)
	);
}
add_action( 'admin_init', 'wefikhire_jobs_register_settings' );

function wefikhire_jobs_menu() {
	add_options_page( 'wefikHire Jobs', 'wefikHire Jobs', 'manage_options', 'wefikhire-jobs', 'wefikhire_jobs_settings_page' );
}
add_action( 'admin_menu', 'wefikhire_jobs_menu' );

function wefikhire_jobs_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$settings = wefikhire_jobs_settings();
	?>
	<div class="wrap">
		<h1><?php esc_html_e( 'wefikHire Jobs', 'wefikhire-jobs' ); ?></h1>
		<form method="post" action="options.php">
			<?php settings_fields( 'wefikhire_jobs' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="wefikhire-site-url"><?php esc_html_e( 'wefikHire address', 'wefikhire-jobs' ); ?></label></th>
					<td>
						<input type="url" class="regular-text" id="wefikhire-site-url" required
							name="<?php echo esc_attr( WEFIKHIRE_JOBS_OPTION ); ?>[site_url]"
							value="<?php echo esc_attr( $settings['site_url'] ); ?>"
							placeholder="https://hire.example.com" />
						<p class="description"><?php esc_html_e( 'The web address of the wefikHire site your company posts jobs on.', 'wefikhire-jobs' ); ?></p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="wefikhire-company"><?php esc_html_e( 'Company', 'wefikhire-jobs' ); ?></label></th>
					<td>
						<input type="text" class="regular-text" id="wefikhire-company" required
							name="<?php echo esc_attr( WEFIKHIRE_JOBS_OPTION ); ?>[company]"
							value="<?php echo esc_attr( $settings['company'] ); ?>"
							placeholder="your-company" />
						<p class="description"><?php esc_html_e( 'The last part of your careers page address on wefikHire, for example your-company.', 'wefikhire-jobs' ); ?></p>
					</td>
				</tr>
			</table>
			<?php submit_button(); ?>
		</form>

		<h2><?php esc_html_e( 'Show your jobs', 'wefikhire-jobs' ); ?></h2>
		<p><?php esc_html_e( 'Add this shortcode to any page or post:', 'wefikhire-jobs' ); ?> <code>[wefikhire_jobs]</code></p>
		<p><?php esc_html_e( 'Options:', 'wefikhire-jobs' ); ?> <code>[wefikhire_jobs layout="grid" theme="dark" accent="#3f5c10"]</code></p>
	</div>
	<?php
}
