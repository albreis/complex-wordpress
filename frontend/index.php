<?php
/**
 * Homepage do frontend — lista os posts lendo direto do MongoDB.
 * Os posts são gravados no Mongo pelo mu-plugin de sync do WordPress,
 * no mesmo formato da REST API com _embed.
 */

declare(strict_types=1);

$uri       = getenv('MONGODB_URI') ?: 'mongodb://mongo:27017';
$db        = getenv('MONGODB_DB') ?: 'wordpress';
$col       = getenv('MONGODB_COLLECTION') ?: 'posts';
$namespace = $db . '.' . $col;

$posts = [];
$error = null;

try {
    $manager = new MongoDB\Driver\Manager($uri);
    $query   = new MongoDB\Driver\Query([], ['sort' => ['date' => -1], 'limit' => 10]);
    $cursor  = $manager->executeQuery($namespace, $query);
    $posts   = $cursor->toArray(); // array de stdClass
} catch (\Throwable $e) {
    $error = $e->getMessage();
}

function h(?string $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
}
?>
<!DOCTYPE html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Frontend (PHP) — Posts do MongoDB</title>
    <style>
        :root { color-scheme: light dark; }
        * { box-sizing: border-box; }
        body {
            font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
            max-width: 760px; margin: 0 auto; padding: 2rem 1.25rem; line-height: 1.6;
        }
        h1 { font-size: 1.8rem; margin-bottom: .25rem; }
        .sub { color: #888; margin-top: 0; font-size: .9rem; }
        article {
            border: 1px solid color-mix(in srgb, currentColor 15%, transparent);
            border-radius: 12px; padding: 1.1rem 1.25rem; margin: 1rem 0;
        }
        article h2 { margin: 0 0 .35rem; font-size: 1.25rem; }
        article h2 a { text-decoration: none; color: inherit; }
        article h2 a:hover { text-decoration: underline; }
        .meta { font-size: .82rem; color: #888; margin-bottom: .6rem; }
        .error { background: color-mix(in srgb, crimson 12%, transparent);
                 border: 1px solid crimson; border-radius: 12px; padding: 1rem 1.25rem; }
        .empty { color: #888; }
    </style>
</head>
<body>
    <h1>Últimos posts</h1>
    <p class="sub">Lendo direto do MongoDB (<code><?= h($namespace) ?></code>), sincronizado pelo WordPress.</p>

<?php if ($error !== null): ?>
    <div class="error">
        <strong>Não foi possível ler os posts do MongoDB.</strong><br>
        <?= h($error) ?>
    </div>
<?php elseif (empty($posts)): ?>
    <p class="empty">Nenhum post no MongoDB ainda. Crie/atualize um post publicado no WordPress.</p>
<?php else: ?>
    <?php foreach ($posts as $post):
        $title   = $post->title->rendered   ?? '(sem título)';
        $excerpt = $post->excerpt->rendered ?? '';
        $link    = $post->link              ?? '#';
        $date    = !empty($post->date) ? date('d/m/Y', strtotime($post->date)) : '';
        $author  = $post->_embedded->author[0]->name ?? null;
        $reading = $post->reading_time ?? null; // campo extra do mu-plugin de exemplo
    ?>
        <article>
            <h2><a href="<?= h($link) ?>" target="_blank" rel="noopener"><?= strip_tags((string) $title) ?></a></h2>
            <div class="meta">
                <?= h($date) ?>
                <?php if ($author): ?> · por <?= h($author) ?><?php endif; ?>
                <?php if ($reading): ?> · <?= (int) $reading ?> min de leitura<?php endif; ?>
            </div>
            <div class="excerpt"><?= strip_tags((string) $excerpt, '<p><a><strong><em>') ?></div>
        </article>
    <?php endforeach; ?>
<?php endif; ?>
</body>
</html>
