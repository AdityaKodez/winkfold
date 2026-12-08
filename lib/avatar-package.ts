import manifest from "@/packages/avatars/package.json";

export const packageName = manifest.name;

const archiveName = manifest.name.split("/").at(-1);
export const packageDownload = `https://registry.npmjs.org/${packageName}/-/${archiveName}-${manifest.version}.tgz`;
