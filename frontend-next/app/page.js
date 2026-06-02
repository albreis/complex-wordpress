import Link from "next/link";
import { getPostsCollection } from "../lib/mongo";
import { getCategory, postPath } from "../lib/posts";

// Renderiza a cada request (lê o estado atual do MongoDB)
export const dynamic = "force-dynamic";

async function getPosts() {
  const col = await getPostsCollection();
  return col
    .find({}, { projection: { _id: 0 } })
    .sort({ date: -1 })
    .limit(10)
    .toArray();
}

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("pt-BR");
}

export default async function Home() {
  let posts = [];
  let error = null;

  try {
    posts = await getPosts();
  } catch (e) {
    error = e?.message || String(e);
  }

  return (
    <main>
      <h1 style={{ fontSize: "1.8rem", marginBottom: ".25rem" }}>Últimos posts</h1>
      <p style={{ color: "#888", marginTop: 0, fontSize: ".9rem" }}>
        Next.js lendo do <strong>MongoDB</strong>. Links no padrão{" "}
        <code>/categoria/post/</code>.{" "}
        <Link href="/categorias">Ver todas as categorias →</Link>
      </p>

      {error ? (
        <div
          style={{
            border: "1px solid crimson",
            borderRadius: 12,
            padding: "1rem 1.25rem",
            background: "rgba(220,20,60,.1)",
          }}
        >
          <strong>Não foi possível ler os posts do MongoDB.</strong>
          <br />
          {error}
        </div>
      ) : posts.length === 0 ? (
        <p style={{ color: "#888" }}>Nenhum post no MongoDB ainda.</p>
      ) : (
        posts.map((post) => {
          const cat = getCategory(post);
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
                <Link
                  href={`/${cat.slug}`}
                  style={{ textTransform: "uppercase", letterSpacing: ".03em", color: "inherit" }}
                >
                  {cat.name}
                </Link>
                {" · "}
                {formatDate(post.date)}
                {author ? ` · por ${author}` : ""}
              </div>
              <div dangerouslySetInnerHTML={{ __html: post.excerpt?.rendered || "" }} />
            </article>
          );
        })
      )}
    </main>
  );
}
