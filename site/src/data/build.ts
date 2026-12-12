// Changes on every build. Added to the URLs of the scripts in public/js so browsers fetch
// the new copy after each deploy instead of reusing a cached old one.
export const BUILD = Date.now().toString(36);
