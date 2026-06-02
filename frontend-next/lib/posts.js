// Helpers puros sobre o documento de post (formato _embed da REST API).

/**
 * Categoria principal do post, a partir dos termos embedados.
 * _embedded["wp:term"][0] = categorias, [1] = tags.
 */
export function getCategory(post) {
  const terms = post?._embedded?.["wp:term"]?.[0] || [];
  const cat = terms.find((t) => t?.taxonomy === "category") || terms[0];
  return cat || { slug: "sem-categoria", name: "Sem categoria" };
}

/** Todas as categorias do post (array de termos da taxonomia category). */
export function getCategories(post) {
  const terms = post?._embedded?.["wp:term"]?.[0] || [];
  return terms.filter((t) => t?.taxonomy === "category");
}

/** Caminho interno no padrão /%category%/%postname%/ */
export function postPath(post) {
  return `/${getCategory(post).slug}/${post.slug}`;
}
