import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  Alert,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RichEditor } from 'react-native-pell-rich-editor';

import { CardBackground } from '@/components/card-background';
import { AppSoundPlayer } from '@/components/app-sound-player';
import { BackEditor } from '@/components/card/back-editor';
import { ContentEditor } from '@/components/card/content-editor';
import { FormattingToolbar } from '@/components/card/formatting-toolbar';
import { colors } from '@/constants/colors';
import { useAppSound } from '@/hooks/use-app-sound';
import { useCards } from '@/hooks/use-cards';
import {
  CARD_PLACEHOLDER_NAME,
  displayCardName,
  EMERGENCY_COLOR,
  hasSignificantContent,
  isEmergencyCard,
} from '@/utils/cards';

const FLIP_DURATION_MS = 450;

export default function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCard, setCardName, setCardFront, setCardBack, deleteCard } = useCards();
  const { soundsEnabled } = useAppSound();

  const card = getCard(id);
  const shouldPreventRemove = Boolean(
    card && (!hasSignificantContent(card) || card.name.trim() === ''),
  );
  const [nameSelection, setNameSelection] = useState<{ start: number; end: number } | undefined>(
    undefined,
  );
  const nameSelectionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nameInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const editorRef = useRef<RichEditor>(null);
  const [rotation] = useState(() => new Animated.Value(0));
  const [activeFace, setActiveFace] = useState<'front' | 'back'>('front');
  const flipping = useRef(false);
  const faceSwitchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (nameSelectionTimer.current) {
        clearTimeout(nameSelectionTimer.current);
      }
      if (faceSwitchTimer.current) {
        clearTimeout(faceSwitchTimer.current);
      }
    };
  }, []);

  function handleNameFocus() {
    setNameSelection({ start: 0, end: 0 });
    if (nameSelectionTimer.current) {
      clearTimeout(nameSelectionTimer.current);
    }
    nameSelectionTimer.current = setTimeout(() => {
      setNameSelection(undefined);
      nameSelectionTimer.current = null;
    }, 150);
  }

  const [soundKey, setSoundKey] = useState<number>(0);
  const [selectedSoundUri, setSelectedSoundUri] = useState<number | null>(null);
  const flipSoundUri = require('../../../assets/sounds/sound2.mp3');

  function playFlipSound() {
    setSelectedSoundUri(flipSoundUri);
    setSoundKey((k) => k + 1);
  }

  const frontStyle = {
    transform: [
      { perspective: 1000 },
      {
        rotateY: rotation.interpolate({
          inputRange: [0, 180],
          outputRange: ['0deg', '180deg'],
        }),
      },
    ],
  };

  const backStyle = {
    transform: [
      { perspective: 1000 },
      {
        rotateY: rotation.interpolate({
          inputRange: [0, 180],
          outputRange: ['180deg', '360deg'],
        }),
      },
    ],
  };

  useEffect(() => {
    if (!card) {
      router.back();
    }
  }, [card]);

  usePreventRemove(shouldPreventRemove, ({ repeat }) => {
    if (!card) {
      return;
    }
    if (!hasSignificantContent(card)) {
      deleteCard(id);
      repeat();
      return;
    }
    Alert.alert(
      'Dá um nome ao cartão',
      'Este cartão tem conteúdo, mas ainda não tem nome. O que deseja fazer?',
      [
        { text: 'Continuar editando', style: 'cancel' },
        {
          text: 'Manter como “Sem título”',
          onPress: repeat,
        },
        {
          text: 'Descartar cartão',
          style: 'destructive',
          onPress: () => {
            deleteCard(id);
            repeat();
          },
        },
      ],
    );
  });

  if (!card) {
    return <View style={styles.missing} />;
  }

  function handleSave() {
    nameInputRef.current?.blur();
    setNameSelection(undefined);
    editorRef.current?.dismissKeyboard();
    Keyboard.dismiss();
  }

  function handleFlip() {
    if (flipping.current) {
      return;
    }
    flipping.current = true;
    playFlipSound();
    nameInputRef.current?.blur();
    setNameSelection(undefined);
    editorRef.current?.dismissKeyboard();
    Keyboard.dismiss();
    const nextFace = activeFace === 'front' ? 'back' : 'front';
    const target = nextFace === 'back' ? 180 : 0;
    if (faceSwitchTimer.current) {
      clearTimeout(faceSwitchTimer.current);
    }
    faceSwitchTimer.current = setTimeout(() => {
      setActiveFace(nextFace);
      faceSwitchTimer.current = null;
    }, FLIP_DURATION_MS / 2);
    Animated.timing(rotation, {
      toValue: target,
      duration: FLIP_DURATION_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setActiveFace(nextFace);
        flipping.current = false;
        if (faceSwitchTimer.current) {
          clearTimeout(faceSwitchTimer.current);
          faceSwitchTimer.current = null;
        }
      } else {
        flipping.current = false;
      }
    });
  }

  function handleDelete() {
    if (!card) {
      return;
    }
    Alert.alert(
      'Excluir cartão',
      `Excluir o cartão “${displayCardName(card)}”? Essa ação não pode ser desfeita.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            deleteCard(card.id);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          onPress={() => router.back()}
          hitSlop={8}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={26} color={colors.primary} />
        </Pressable>
        <Image
          source={require('../../../assets/images/Axei.png')}
          style={styles.topIcon}
          contentFit="contain"
          accessibilityLabel="Ícone do Axei"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Opções do cartão"
          onPress={handleDelete}
          hitSlop={8}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={24} color={colors.primary} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.cardStage}>
          <Animated.View
            pointerEvents={activeFace === 'front' ? 'auto' : 'none'}
            style={[styles.cardFace, frontStyle]}
          >
            <CardBackground seed={card.backgroundSeed} style={styles.faceBackground} />
            <View style={[styles.faceContent, styles.frontFaceContent]}>
              <View style={[styles.frontStrip, styles.cardMenuBar]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Salvar e recolher teclado"
                  onPress={handleSave}
                  hitSlop={8}
                  style={({ pressed }) => [styles.stripButton, pressed && styles.pressed]}
                >
                  <Ionicons name="save-outline" size={24} color={colors.primary} />
                </Pressable>
                <TextInput
                  ref={nameInputRef}
                  style={[styles.nameInput, isEmergencyCard(card) && styles.nameInputEmergency]}
                  value={card.name}
                  selection={nameSelection}
                  onChangeText={(text) => {
                    setCardName(card.id, text);
                    setNameSelection(undefined);
                  }}
                  onFocus={handleNameFocus}
                  placeholder={CARD_PLACEHOLDER_NAME}
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Nome do cartão"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Girar para o verso"
                  onPress={handleFlip}
                  hitSlop={8}
                  style={({ pressed }) => [styles.stripButton, pressed && styles.pressed]}
                >
                  <Ionicons name="sync-outline" size={22} color={colors.primary} />
                </Pressable>
              </View>

              <View style={styles.editorBox}>
                <ContentEditor
                  content={card.front}
                  editorRef={editorRef}
                  onChange={(html) => setCardFront(card.id, html)}
                />
              </View>
              <View style={styles.tools}>
                <FormattingToolbar editorRef={editorRef} />
              </View>
            </View>
          </Animated.View>

          <Animated.View
            pointerEvents={activeFace === 'back' ? 'auto' : 'none'}
            style={[styles.cardFace, backStyle]}
          >
            <CardBackground seed={card.backgroundSeed} style={styles.faceBackground} />
            <View style={[styles.faceContent, styles.frontFaceContent]}>
              <View style={[styles.frontStrip, styles.cardMenuBar]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Salvar e recolher teclado"
                  onPress={handleSave}
                  hitSlop={8}
                  style={({ pressed }) => [styles.stripButton, pressed && styles.pressed]}
                >
                  <Ionicons name="save-outline" size={24} color={colors.primary} />
                </Pressable>
                <Text style={styles.backTitle}>Verso</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Girar para a frente"
                  onPress={handleFlip}
                  hitSlop={8}
                  style={({ pressed }) => [styles.stripButton, pressed && styles.pressed]}
                >
                  <Ionicons name="sync-outline" size={22} color={colors.primary} />
                </Pressable>
              </View>
              <BackEditor
                back={card.back}
                onChange={(back) => setCardBack(card.id, back)}
              />
            </View>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
      {selectedSoundUri && (
        <AppSoundPlayer source={selectedSoundUri} key={soundKey} enabled={soundsEnabled} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  missing: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 6,
    flexShrink: 0,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topIcon: {
    width: 44,
    height: 44,
  },
  pressed: {
    opacity: 0.6,
  },
  cardStage: {
    flex: 1,
    marginHorizontal: 6,
    marginVertical: 8,
  },
  cardFace: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 20,
    overflow: 'hidden',
    backfaceVisibility: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
    backgroundColor: colors.surface,
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  keyboardView: {
    flex: 1,
  },
  faceBackground: {
    borderRadius: 20,
  },
  faceContent: {
    flex: 1,
    padding: 14,
  },
  frontFaceContent: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  editorBox: {
    flex: 1,
    minHeight: 0,
    marginTop: 4,
    marginBottom: 4,
    marginHorizontal: 0,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.55)',
    paddingHorizontal: 8,
    paddingTop: 6,
    overflow: 'hidden',
  },
  frontStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardMenuBar: {
    minHeight: 40,
    paddingHorizontal: 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  stripButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameInput: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    paddingVertical: 6,
  },
  nameInputEmergency: {
    color: EMERGENCY_COLOR,
  },
  backTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    marginTop: 0,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
});
