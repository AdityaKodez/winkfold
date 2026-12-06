import manifest from "@/packages/avatars/package.json";

export const packageName = manifest.name;

const archiveName = manifest.name.replace(/^@/, "").replace("/", "-");
export const packageDownload = `/downloads/${archiveName}-${manifest.version}.tgz`;
