import manifest from "@/packages/avatars/package.json";

const archiveName = manifest.name.replace(/^@/, "").replace("/", "-");
export const packageDownload = `/downloads/${archiveName}-${manifest.version}.tgz`;
