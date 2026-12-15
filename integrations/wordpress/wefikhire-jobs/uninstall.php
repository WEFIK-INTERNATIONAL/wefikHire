<?php
// Runs when the plugin is deleted from WordPress: remove its one saved setting.
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( 'wefikhire_jobs_settings' );
