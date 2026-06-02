FROM php:8.3-apache

# Extensão mongodb para o frontend ler os posts direto do MongoDB
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends $PHPIZE_DEPS libssl-dev pkg-config; \
    pecl install mongodb; \
    docker-php-ext-enable mongodb; \
    apt-get purge -y --auto-remove $PHPIZE_DEPS libssl-dev pkg-config; \
    rm -rf /var/lib/apt/lists/* /tmp/pear
