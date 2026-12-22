import Avatar from "@winkfold/avatars";
import { BlocksAvatar } from "@winkfold/avatars/blocks";

// Compile existing consumer code without casts or narrowing to catch event type regressions.
export const legacyAvatar = (
  <Avatar
    src="/photo.jpg"
    onClick={event => event.currentTarget.createSVGPoint()}
    onKeyDown={event => event.currentTarget.getScreenCTM()}
    onKeyUp={event => event.currentTarget.getBBox()}
    imgProps={{ onClick: event => event.currentTarget.decode() }}
  />
);

export const legacyPack = <BlocksAvatar onClick={event => event.currentTarget.createSVGPoint()} />;
