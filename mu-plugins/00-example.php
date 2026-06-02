<?php
/**
 * Plugin Name: Exemplo MU-Plugin
 * Description: Plugin de exemplo carregado automaticamente (must-use). Edite ou remova à vontade.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// Exemplo: expor um campo extra na REST API dos posts.
add_action( 'rest_api_init', function () {
    register_rest_field( 'post', 'reading_time', array(
        'get_callback' => function ( $post ) {
            $content = get_post_field( 'post_content', $post['id'] );
            $words   = str_word_count( wp_strip_all_tags( $content ) );
            return max( 1, (int) ceil( $words / 200 ) ); // minutos
        },
        'schema' => array(
            'description' => 'Tempo estimado de leitura em minutos',
            'type'        => 'integer',
        ),
    ) );
} );
