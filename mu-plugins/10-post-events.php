<?php
/**
 * Plugin Name: Post Events Publisher
 * Description: Publica eventos de post (published/updated/trashed) num Redis Stream.
 *              O WordPress NÃO escreve no Mongo — quem consome o stream e grava
 *              no banco de cada cliente é o worker.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

class Complex_Post_Events {

    /** @var \Redis|null */
    private $redis;
    private $stream;

    public function __construct() {
        $host = getenv( 'REDIS_HOST' ) ?: 'redis';
        $port = (int) ( getenv( 'REDIS_PORT' ) ?: 6379 );
        $this->stream = getenv( 'POSTS_STREAM' ) ?: 'posts:events';

        try {
            $this->redis = new Redis();
            $this->redis->connect( $host, $port, 2.0 );
        } catch ( \Throwable $e ) {
            $this->redis = null;
            error_log( '[post-events] falha ao conectar no Redis: ' . $e->getMessage() );
        }

        // transition_post_status entrega status antigo e novo. Só emitimos três
        // eventos: published, updated e trashed. Qualquer outra transição
        // (rascunho, pending, exclusão definitiva, etc.) é ignorada.
        add_action( 'transition_post_status', array( $this, 'on_transition' ), 20, 3 );
    }

    /**
     * Monta o post no formato da REST API com _embed (mesmo shape do endpoint).
     */
    private function build_embed_data( $post_id ) {
        $request = new WP_REST_Request( 'GET', '/wp/v2/posts/' . $post_id );
        $request->set_param( '_embed', '1' );
        $request->set_param( 'context', 'view' );

        $response = rest_do_request( $request );
        if ( $response->is_error() ) {
            return null;
        }

        return rest_get_server()->response_to_data( $response, true );
    }

    /**
     * Publica um evento no stream. Fila única; o tipo vai no campo "action".
     */
    private function publish( $action, $post_id, $payload = null ) {
        if ( ! $this->redis ) {
            return;
        }

        $fields = array(
            'action' => $action,
            'id'     => (string) $post_id,
            'ts'     => gmdate( 'c' ),
        );
        if ( null !== $payload ) {
            $fields['payload'] = wp_json_encode( $payload );
        }

        try {
            // '*' = id automático; preserva a ordem de chegada (importante p/ create->update->delete)
            $this->redis->xAdd( $this->stream, '*', $fields );
        } catch ( \Throwable $e ) {
            error_log( '[post-events] xAdd falhou: ' . $e->getMessage() );
        }
    }

    /**
     * Emite apenas: published, updated e trashed.
     *
     * @param string   $new_status Novo status.
     * @param string   $old_status Status anterior.
     * @param \WP_Post $post       Objeto do post.
     */
    public function on_transition( $new_status, $old_status, $post ) {
        if ( 'post' !== $post->post_type ) {
            return;
        }

        // Publicação ou atualização de um post publicado -> upsert no Mongo
        if ( 'publish' === $new_status ) {
            $data = $this->build_embed_data( $post->ID );
            if ( ! $data ) {
                return;
            }
            $action = ( 'publish' === $old_status ) ? 'updated' : 'published';
            $this->publish( $action, $post->ID, $data );
            return;
        }

        // Post publicado foi para a lixeira -> remover do Mongo
        if ( 'trash' === $new_status && 'publish' === $old_status ) {
            $this->publish( 'trashed', $post->ID );
        }

        // Qualquer outra transição (rascunho, pending, etc.) é ignorada.
    }
}

new Complex_Post_Events();
