import { BAUHAUS_ART } from "@/packages/avatars/dist/seasons/bauhaus.js";
import { createGridAvatar } from "./grid-avatar";

const GridAvatar = createGridAvatar(BAUHAUS_ART);
const faces = ["frill", "cuppa", "dizzy", "clover", "fizz"];

/** The Bauhaus flowers that peek over the signup pill. */
export default function SignupFaces() {
  return faces.map((face, index) => (
    <span key={face}>
      <GridAvatar name={face} avatar={`bauhaus/${face}`} shape="auto" palette="default" size={72} interactive idPrefix={`wf-su${index}`} />
    </span>
  ));
}
