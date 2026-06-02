import Link from "next/link";
import { notFound } from "next/navigation";
import { getPostsCollection } from "../../lib/mongo";
import { getCategories, postPath } from "../../lib/posts";

export const dynamic = "force-dynamic";

async function getCategoryPosts(slug) {
  const col = await getPostsCollection();
  const query = {
    "_embedded.wp:term": {
      $elemMatch: { $elemMatch: { taxonomy: "category", slug } },
    },
  };
  return col.find(query, { projection: { _id: 0 } }).sort({ date: -1 }).toArray();
}

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("pt-BR");
}

// Nome "bonito" da categoria a partir dos posts retornados
function categoryName(posts, slug) {
  for (const p of posts) {
    const c = getCategories(p).find((c) => c.slug === slug);
    if (c) return c.name;
  }
  return slug;
}

export async function generateMetadata({ params }) {
  const slug = decodeURIComponent(params.category);
  const posts = await getCategoryPosts(slug);
  return { title: `Categoria: ${categoryName(posts, slug)}` };
}

export default async function CategoryPage({ params }) {
  const slug = decodeURIComponent(params.category);
  const posts = await getCategoryPosts(slug);

  // Sem posts nessa categoria -> categoria inexistente no espelho
  if (posts.length === 0) {
    notFound();
  }

  const name = categoryName(posts, slug);

  return (
    <main>
      <p style={{ fontSize: ".85rem", marginBottom: "1rem" }}>
        <Link href="/" style={{ color: "#888", textDecoration: "none" }}>
          ← Início
        </Link>
        {"  ·  "}
        <Link href="/categorias" style={{ color: "#888", textDecoration: "none" }}>
          Todas as categorias
        </Link>
      </p>

      <h1 style={{ fontSize: "1.8rem", marginBottom: ".25rem" }}>{name}</h1>
      <p style={{ color: "#888", marginTop: 0, fontSize: ".9rem" }}>
        {posts.length} post{posts.length > 1 ? "s" : ""} nesta categoria.
      </p>

      {posts.map((post) => {
        const author = post?._embedded?.author?.[0]?.name;
        return (
          <article
            key={post.id}
            style={{
              border: "1px solid rgba(128,128,128,.3)",
              borderRadius: 12,
              padding: "1.1rem 1.25rem",
              margin: "1rem 0",
            }}
          >
            <h2 style={{ margin: "0 0 .35rem", fontSize: "1.25rem" }}>
              <Link
                href={postPath(post)}
                style={{ textDecoration: "none", color: "inherit" }}
                dangerouslySetInnerHTML={{ __html: post.title?.rendered || "(sem título)" }}
              />
            </h2>
            <div style={{ fontSize: ".82rem", color: "#888", marginBottom: ".6rem" }}>
              {formatDate(post.date)}
              {author ? ` · por ${author}` : ""}
            </div>
            <div dangerouslySetInnerHTML={{ __html: post.excerpt?.rendered || "" }} />
          </article>
        );
      })}
    </main>
  );
}
