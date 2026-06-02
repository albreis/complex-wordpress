import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPostsCollection } from "../../../lib/mongo";
import { getCategory, postPath } from "../../../lib/posts";

export const dynamic = "force-dynamic";

async function getPostBySlug(slug) {
  const col = await getPostsCollection();
  return col.findOne({ slug }, { projection: { _id: 0 } });
}

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("pt-BR");
}

export async function generateMetadata({ params }) {
  const post = await getPostBySlug(decodeURIComponent(params.slug));
  return { title: post ? post.title?.rendered : "Post não encontrado" };
}

export default async function PostPage({ params }) {
  const slug = decodeURIComponent(params.slug);
  const category = decodeURIComponent(params.category);

  const post = await getPostBySlug(slug);
  if (!post) {
    notFound();
  }

  // Redireciona para a URL canônica se a categoria na URL não bater
  const cat = getCategory(post);
  if (category !== cat.slug) {
    redirect(postPath(post));
  }

  const author = post?._embedded?.author?.[0]?.name;
  const media = post?._embedded?.["wp:featuredmedia"]?.[0]?.source_url;

  return (
    <main>
      <p style={{ fontSize: ".85rem", marginBottom: "1rem" }}>
        <Link href="/" style={{ color: "#888", textDecoration: "none" }}>
          ← Voltar
        </Link>
      </p>

      <div style={{ fontSize: ".82rem", color: "#888", marginBottom: ".4rem" }}>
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

      <h1
        style={{ fontSize: "2rem", margin: "0 0 1rem", lineHeight: 1.2 }}
        dangerouslySetInnerHTML={{ __html: post.title?.rendered || "(sem título)" }}
      />

      {media ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={media}
          alt=""
          style={{ width: "100%", height: "auto", borderRadius: 12, marginBottom: "1.5rem" }}
        />
      ) : null}

      <article
        style={{ fontSize: "1.05rem" }}
        dangerouslySetInnerHTML={{ __html: post.content?.rendered || "" }}
      />
    </main>
  );
}
