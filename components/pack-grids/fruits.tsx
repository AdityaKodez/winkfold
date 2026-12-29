"use client";

import { lazy, memo, Suspense, type ComponentProps } from "react";
import type { AvatarShape, CompiledAvatar } from "@winkfold/avatars/art";
import { createGridAvatar } from "@/components/grid-avatar";
import { createPackGrid } from "./create-pack-grid";

const loaders = {
  auto: () => import("@/public/art/field-fruits-grid-auto.json"),
  circle: () => import("@/public/art/field-fruits-grid-circle.json"),
  squircle: () => import("@/public/art/field-fruits-grid-squircle.json"),
  square: () => import("@/public/art/field-fruits-grid-square.json"),
};

export async function loadFruitGrid(shape: AvatarShape) {
  return (await loaders[shape]()).default as readonly CompiledAvatar[];
}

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
