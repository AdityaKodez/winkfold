"use client";

import { lazy, memo, Suspense, type ComponentProps } from "react";
import type { AvatarShape } from "@winkfold/avatars/art";
import { createGridAvatar } from "@/components/grid-avatar";
import { loadFruitGrid } from "@/lib/fruit-grid";
import { createPackGrid } from "./create-pack-grid";

export { loadFruitGrid };

function preview(shape: AvatarShape) {
  return lazy(async () => ({ default: createGridAvatar(await loadFruitGrid(shape)) }));
}

const previews = {
  auto: preview("auto"), circle: preview("circle"), squircle: preview("squircle"), square: preview("square"),
};

export const FruitGridAvatar = memo(function FruitGridAvatar(props: ComponentProps<ReturnType<typeof createGridAvatar>>) {
  const Avatar = previews[props.shape];
  return (
    <Suspense fallback={<span style={{ width: props.size, height: props.size }} />}>
      <Avatar {...props} />
    </Suspense>
  );
});

export async function loadFruitPackGrid(shape: AvatarShape) {
  return { default: createPackGrid(await loadFruitGrid(shape), shape) };
}
