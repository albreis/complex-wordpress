FROM wordpress:latest

# Extensão redis (phpredis) — o WP publica eventos de post no Redis Stream.
# Quem grava no Mongo é o worker dos clientes, não o WordPress.
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends $PHPIZE_DEPS; \
    yes '' | pecl install redis; \
    docker-php-ext-enable redis; \
    apt-get purge -y --auto-remove $PHPIZE_DEPS; \
    rm -rf /var/lib/apt/lists/* /tmp/pear
