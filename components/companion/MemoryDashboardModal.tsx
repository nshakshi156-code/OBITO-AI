import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { FONT_FAMILIES } from '@/constants/theme';
import { PERSONALITY_MODES } from '@/services/companion/companionBrainService';
import {
  useCompanionMemoryStore,
  type CompanionPersonalityMode,
} from '@/stores/useCompanionMemoryStore';

export interface MemoryDashboardModalProps {
  visible: boolean;
  onClose: () => void;
}

export function MemoryDashboardModal({ visible, onClose }: MemoryDashboardModalProps) {
  const store = useCompanionMemoryStore();
  const [newMemory, setNewMemory] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleAdd = () => {
    if (store.addMemory(newMemory, 'preference')) {
      setNewMemory('');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="sparkles" size={18} color="#8B5CF6" />
              <Text style={styles.title}>MY AI MEMORY</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close memory dashboard">
              <Ionicons name="close" size={20} color="#F8FAFC" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.honestBanner}>
              <Text style={styles.honestText}>
                Saved privately on this device (`expo-secure-store` / `localStorage`). Cloud Firestore sync activates once Firebase Admin credentials are configured.
              </Text>
            </View>

            <Text style={styles.section}>MENTOR PERSONALITY</Text>
            <View style={styles.chipRow}>
              {(Object.keys(PERSONALITY_MODES) as CompanionPersonalityMode[]).map((key) => {
                const mode = PERSONALITY_MODES[key];
                const active = store.personality === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => store.setPersonality(key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {mode.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Remember Study Preferences</Text>
              <Switch value={store.memoryEnabled} onValueChange={store.setMemoryEnabled} />
            </View>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Temporary Mode (No New Memories)</Text>
              <Switch value={store.temporaryMode} onValueChange={store.setTemporaryMode} />
            </View>

            <Text style={styles.section}>ADD A PREFERENCE OR GOAL</Text>
            <View style={styles.addRow}>
              <TextInput
                value={newMemory}
                onChangeText={setNewMemory}
                placeholder="e.g. Explain Physics using diagrams"
                placeholderTextColor="#ADB5C5"
                style={styles.input}
                onSubmitEditing={handleAdd}
              />
              <Pressable onPress={handleAdd} style={styles.addBtn} accessibilityLabel="Save memory">
                <Text style={styles.addBtnText}>Save</Text>
              </Pressable>
            </View>

            <Text style={styles.section}>SAVED MEMORIES ({store.memories.length})</Text>
            {store.memories.length === 0 ? (
              <Text style={styles.empty}>
                No saved memories yet. Say “Remember that …” in chat or add one above.
              </Text>
            ) : (
              store.memories.map((mem) => (
                <View key={mem.id} style={styles.memCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memCat}>{mem.category.toUpperCase()}</Text>
                    <Text style={styles.memText}>{mem.content}</Text>
                  </View>
                  <Pressable
                    onPress={() => store.deleteMemory(mem.id)}
                    accessibilityLabel="Delete memory"
                    style={styles.delBtn}
                  >
                    <Ionicons name="trash-outline" size={16} color="#FF304F" />
                  </Pressable>
                </View>
              ))
            )}

            {store.memories.length > 0 ? (
              confirmClear ? (
                <View style={styles.confirmRow}>
                  <Pressable onPress={() => setConfirmClear(false)} style={styles.cancelBtn}>
                    <Text style={styles.cancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      store.clearAllMemories();
                      setConfirmClear(false);
                    }}
                    style={styles.clearBtn}
                  >
                    <Text style={styles.clearText}>Confirm Clear All</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={() => setConfirmClear(true)} style={styles.clearOutlineBtn}>
                  <Text style={styles.clearText}>Clear All AI Memories</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(7,8,13,0.84)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 480, maxHeight: '88%', backgroundColor: '#10121B', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(139,92,246,0.48)', overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(248,250,252,0.1)' },
  title: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 16, color: '#F8FAFC', letterSpacing: 1.4 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, gap: 12 },
  honestBanner: { padding: 10, borderRadius: 10, backgroundColor: 'rgba(139,92,246,0.14)', borderWidth: 1, borderColor: 'rgba(139,92,246,0.35)' },
  honestText: { fontFamily: FONT_FAMILIES.body, fontSize: 11.5, color: '#C4B5FD', lineHeight: 16 },
  section: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, letterSpacing: 1.5, color: '#ADB5C5', marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 36, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(248,250,252,0.16)', backgroundColor: '#181B26', justifyContent: 'center' },
  chipActive: { borderColor: '#8B5CF6', backgroundColor: 'rgba(139,92,246,0.24)' },
  chipText: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: '#ADB5C5' },
  chipTextActive: { color: '#F8FAFC' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 42 },
  toggleLabel: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 13, color: '#F8FAFC' },
  addRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(248,250,252,0.16)', backgroundColor: '#181B26', color: '#F8FAFC', fontFamily: FONT_FAMILIES.body, fontSize: 13, paddingHorizontal: 12 },
  addBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#8B5CF6', alignItems: 'center', justifyContent: 'center' },
  addBtnText: { fontFamily: FONT_FAMILIES.nav, fontSize: 12.5, color: '#F8FAFC' },
  empty: { fontFamily: FONT_FAMILIES.body, fontSize: 12.5, color: '#ADB5C5' },
  memCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 12, backgroundColor: '#181B26', borderWidth: 1, borderColor: 'rgba(248,250,252,0.12)' },
  memCat: { fontFamily: FONT_FAMILIES.nav, fontSize: 9.5, color: '#8B5CF6', letterSpacing: 1 },
  memText: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: '#F8FAFC', marginTop: 2 },
  delBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  confirmRow: { flexDirection: 'row', gap: 8 },
  cancelBtn: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(248,250,252,0.2)', alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontFamily: FONT_FAMILIES.nav, fontSize: 12.5, color: '#ADB5C5' },
  clearBtn: { flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: '#E11D36', alignItems: 'center', justifyContent: 'center' },
  clearOutlineBtn: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,48,79,0.5)', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  clearText: { fontFamily: FONT_FAMILIES.nav, fontSize: 12.5, color: '#FF304F' },
});
