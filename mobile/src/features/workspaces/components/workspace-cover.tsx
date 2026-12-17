import React, { useState } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { defaultCoverFor } from '../default-covers';
import { groupThemeFor } from '../group-theme';
import { topicCoverFor } from '../topic-covers';
import { useUploadedCover } from '../use-uploaded-cover';
import { fonts } from '../../../design/typography';

/** Every bundled cover is 1000x688; a frame of this shape crops nothing. */
export const COVER_ASPECT = 16 / 11;

/** What Core API stores an uploaded cover as (1200x400). */
export const UPLOADED_COVER_ASPECT = 3;

interface WorkspaceCoverProps {
  workspaceId: string;
  name: string;
  /** What the group is about, which decides the picture when it is known. */
  topics?: readonly string[];
  /** Whether a picture was uploaded; skips the request when false. */
  hasCover?: boolean;
  /** The group's last update, so a replaced picture is fetched again. */
  version?: string;
  /**
   * `fill` crops to the frame, as the cards do. `whole` never crops an uploaded
   * picture: it sits at its own shape on a blurred copy of itself.
   */
  fit?: 'fill' | 'whole';
  /** Darkens the lower half for text written over it. */
  scrim?: boolean;
}

/**
 * The picture a group is seen by — a fill layer, not a band.
 *
 * It covers its whole container so the card's text sits on top of it rather
 * than beside it. A group that uploaded a cover gets it, as on the web; every
 * other group gets one of the bundled defaults, chosen so no two groups in a
 * list share one. That is a default and not a placeholder: cards have to look
 * distinct before anyone uploads anything.
 *
 * The gradient stays underneath the picture. It paints with no decoding, so a
 * card is never a grey rectangle for a frame, and it is what remains if the
 * file cannot be read at all.
 *
 * What the group is about wins over the hashed default where it is known, so
 * a card shows what the group holds rather than a colour it was dealt.
 */
export function WorkspaceCover(props: WorkspaceCoverProps) {
  const { workspaceId, name, topics, hasCover = false, version, fit = 'fill', scrim = true } = props;
  const [broken, setBroken] = useState(false);
  const uploaded = useUploadedCover(workspaceId, hasCover, version);
  const { source } = topicCoverFor(topics) ?? defaultCoverFor(workspaceId);
  const theme = groupThemeFor(workspaceId);

  return (
    <View style={styles.cover}>
      <LinearGradient
        colors={[theme.from, theme.via, theme.to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {broken ? (
        // Nothing decoded: the initial becomes the texture the picture would
        // have been, bled off the edge so it reads as texture behind the
        // title rather than as a second label.
        <Text style={styles.mark}>{name.trim().charAt(0).toUpperCase() || '?'}</Text>
      ) : (
        <Picture
          source={uploaded ? { uri: uploaded } : source}
          whole={fit === 'whole' && uploaded !== null}
          onError={() => setBroken(true)}
        />
      )}

      {scrim && (
        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.26)', 'rgba(0,0,0,0.58)']}
          locations={[0.38, 0.7, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
    </View>
  );
}

interface PictureProps {
  readonly source: React.ComponentProps<typeof Image>['source'];
  readonly whole: boolean;
  readonly onError: () => void;
}

function Picture({ source, whole, onError }: PictureProps) {
  return (
    <>
      <Image
        source={source}
        style={styles.fill}
        resizeMode="cover"
        blurRadius={whole ? 18 : 0}
        onError={onError}
        testID="cover-image"
        accessibilityRole="image"
        accessibilityLabel=""
      />
      {whole && <Image source={source} style={styles.whole} resizeMode="contain" testID="cover-whole" accessibilityLabel="" />}
    </>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  // An explicit size: an Image given only insets keeps its own natural size on
  // the web build, which drew the picture cropped to its top-left corner.
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  // Against the lower edge: the strip above it is under the status bar.
  whole: { position: 'absolute', left: 0, bottom: 0, width: '100%', aspectRatio: UPLOADED_COVER_ASPECT },
  mark: {
    position: 'absolute',
    right: -14,
    top: -30,
    fontSize: 132,
    lineHeight: 132,
    letterSpacing: -5,
    color: 'rgba(255, 255, 255, 0.14)',
    fontFamily: fonts.bold,
  },
});
