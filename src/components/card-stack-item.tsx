import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CardBackground } from '@/components/card-background';
import { colors } from '@/constants/colors';
import type { Card } from '@/types/card';
import { displayCardName, EMERGENCY_COLOR, htmlToPlainText, isEmergencyCard } from '@/utils/cards';

type CardStackItemProps = {
  card: Card;
  width: number;
  height: number;
  top: number;
  zIndex: number;
  shuffleSeed?: number;
  shuffleDirection?: number;
  shuffleAxis?: 'x' | 'y' | null;
  shuffleIntensity?: number;
  showFrontPreview?: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
};

function previewText(html: string): string {
  return htmlToPlainText(html.replace(/<\/p>/gi, '\n'))
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function createMotion(value: Animated.Value, targets: number[], durations: number[]) {
  return Animated.sequence(
    targets.map((toValue, index) =>
      Animated.timing(value, {
        toValue,
        duration: durations[index],
        easing: index === 0 ? Easing.out(Easing.quad) : Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ),
  );
}

export function CardStackItem({
  card,
  width,
  height,
  top,
  zIndex,
  shuffleSeed = 0,
  shuffleDirection = 1,
  shuffleAxis = null,
  shuffleIntensity = 1,
  showFrontPreview = false,
  onPress,
  onToggleFavorite,
}: CardStackItemProps) {
  const emergency = isEmergencyCard(card);
  const [motion] = useState(() => ({
    x: new Animated.Value(0),
    y: new Animated.Value(0),
    rotate: new Animated.Value(0),
  }));

  useEffect(() => {
    if (!shuffleSeed) {
      return;
    }
    const intensity = shuffleAxis === 'x' ? shuffleIntensity * 2.5 : shuffleIntensity;
    const bias = shuffleDirection === -1 ? 1 : -1;
    const direction = Math.random() < 0.5 ? bias : bias * -1;
    const baseDistance = 50 + Math.random() * 80;
    const baseAngle = 4 + Math.random() * 8;

    if (shuffleAxis === 'x') {
      const distance = direction * Math.min(width * (0.12 + Math.random() * 0.06), 90);
      const offsetsX = [
        distance,
        -distance * (0.35 + Math.random() * 0.3),
        distance * (0.2 + Math.random() * 0.35),
        -distance * Math.random() * 0.2,
        0,
      ];
      const offsetsY = [
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 6,
        0,
      ];
      const angle = direction * (2 + Math.random() * 2);
      const offsetsRotate = [
        angle,
        -angle * (0.35 + Math.random() * 0.3),
        angle * (0.2 + Math.random() * 0.35),
        -angle * Math.random() * 0.2,
        0,
      ];
      Animated.parallel([
        createMotion(motion.x, offsetsX, [130, 130, 130, 130, 170]),
        createMotion(motion.y, offsetsY, [130, 130, 130, 130, 170]),
        createMotion(motion.rotate, offsetsRotate, [130, 130, 130, 130, 170]),
      ]).start();
    } else {
      const distance = direction * baseDistance * intensity;
      const angle = direction * baseAngle * intensity;
      Animated.parallel([
        createMotion(motion.x, [distance, 0], [240, 400]),
        createMotion(motion.rotate, [angle, 0], [240, 400]),
      ]).start();
    }
  }, [shuffleSeed, shuffleDirection, shuffleAxis, shuffleIntensity, width, motion]);

  const shuffleStyle = {
    transform: [
      { translateX: motion.x },
      { translateY: motion.y },
      { perspective: 1000 },
      {
        rotate: motion.rotate.interpolate({
          inputRange: [-180, 180],
          outputRange: ['-180deg', '180deg'],
        }),
      },
    ],
  };

  return (
    <Animated.View style={[styles.cardSlot, { top, zIndex }, shuffleStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir cartão ${displayCardName(card)}`}
        onPress={onPress}
        style={({ pressed }) => [styles.card, { width, height }, pressed && styles.pressed]}
      >
      <CardBackground seed={card.backgroundSeed} />
      <View style={styles.strip}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            card.favorite
              ? `Remover cartão ${displayCardName(card)} dos favoritos`
              : `Adicionar cartão ${displayCardName(card)} aos favoritos`
          }
          accessibilityState={{ selected: card.favorite }}
          onPress={onToggleFavorite}
          hitSlop={8}
          style={({ pressed }) => [styles.favoriteButton, pressed && styles.pressedIcon]}
        >
          <Ionicons
            name={card.favorite ? 'star' : 'star-outline'}
            size={20}
            color={card.favorite ? colors.favorite : colors.textMuted}
          />
        </Pressable>
        <Text style={[styles.name, emergency && styles.nameEmergency]} numberOfLines={1}>
          {displayCardName(card)}
        </Text>
        <View style={styles.favoriteButton} />
      </View>
      <View style={styles.nameDivider} />
      {emergency || showFrontPreview ? (
        <ScrollView
          style={styles.previewScroll}
          contentContainerStyle={styles.previewScrollContent}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.frontPreview}>{previewText(card.front)}</Text>
        </ScrollView>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardSlot: {
    position: 'absolute',
    left: 0,
    right: 0,
    marginHorizontal: 14,
  },
  card: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
    backgroundColor: colors.surface,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.995 }],
  },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  favoriteButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressedIcon: {
    opacity: 0.5,
  },
  name: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  nameEmergency: {
    color: EMERGENCY_COLOR,
  },
  nameDivider: {
    height: 1,
    marginHorizontal: 10,
    backgroundColor: colors.borderStrong,
  },
  previewScroll: {
    flex: 1,
  },
  previewScrollContent: {
    paddingBottom: 12,
  },
  frontPreview: {
    paddingHorizontal: 14,
    paddingTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
});
