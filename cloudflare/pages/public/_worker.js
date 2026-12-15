// Pages supports an external DNS provider for just the Winkfold subdomain.
const proxy = {
  fetch(request, env) {
    return env.WINKFOLD.fetch(request);
  },
};

export default proxy;
