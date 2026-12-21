const pagesBasePath = process.env.GITHUB_PAGES_BASE_PATH;

export default {
  basename: pagesBasePath || "/",
  ssr: false,
  prerender: true,
};
