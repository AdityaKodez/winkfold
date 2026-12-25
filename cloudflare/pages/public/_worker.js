// Keep existing API clients, embedded artwork and cached pages working on the old host.
const servicePath = /^\/(?:api|_next|assets|art|downloads|sounds|used-by|wall-of-fame|cdn-cgi|\.well-known)(?:\/|$)/;
const filePath = /\.[^/]+\/?$/;

const proxy = {
  fetch(request, env) {
    const url = new URL(request.url);
    if (
      url.hostname === "winkfold.akoder.xyz" &&
      (request.method === "GET" || request.method === "HEAD") &&
      !servicePath.test(url.pathname) &&
      !filePath.test(url.pathname)
    ) {
      return Response.redirect(`https://winkfold.dev${url.pathname}${url.search}`, 308);
    }

    return env.WINKFOLD.fetch(request);
  },
};

export default proxy;
