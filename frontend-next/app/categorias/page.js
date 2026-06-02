import Link from "next/link";
import { getPostsCollection } from "../../lib/mongo";
import { getCategories } from "../../lib/posts";

export const dynamic = "force-dynamic";

export const metadata = { title: "Categorias" };

// Agrega as categorias a partir dos posts (não há coleção separada de termos).
async function getAllCategories() {
  const col = await getPostsCollection();
  const posts = await col
    .find({}, { projection: { "_embedded.wp:term": 1, _id: 0 } })
    .toArray();

  const map = new Map();
  for (const post of posts) {
    for (const cat of getCategories(post)) {
      const entry = map.get(cat.slug) || { slug: cat.slug, name: cat.name, count: 0 };
      entry.count += 1;
      map.set(cat.slug, entry);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export default async function CategoriesPage() {
  let categories = [];
  let error = null;
  try {
    categories = await getAllCategories();
  } catch (e) {
    error = e?.message || String(e);
  }

  return (
    <main>
      <p style={{ fontSize: ".85rem", marginBottom: "1rem" }}>
        <Link href="/" style={{ color: "#888", textDecoration: "none" }}>
          ← Início
        </Link>
      </p>

      <h1 style={{ fontSize: "1.8rem", marginBottom: ".25rem" }}>Categorias</h1>
      <p style={{ color: "#888", marginTop: 0, fontSize: ".9rem" }}>
        Agrupadas a partir dos posts no MongoDB.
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
          <strong>Não foi possível ler as categorias.</strong>
          <br />
          {error}
        </div>
      ) : categories.length === 0 ? (
        <p style={{ color: "#888" }}>Nenhuma categoria ainda.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {categories.map((cat) => (
            <li
              key={cat.slug}
              style={{
                borderBottom: "1px solid rgba(128,128,128,.2)",
                padding: ".7rem 0",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <Link href={`/${cat.slug}`} style={{ textDecoration: "none" }}>
                {cat.name}
              </Link>
              <span style={{ color: "#888", fontSize: ".85rem" }}>{cat.count}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
