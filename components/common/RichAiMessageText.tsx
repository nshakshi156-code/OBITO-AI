import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { THEME } from '@/constants/theme';

export interface RichAiMessageTextProps {
  content: string;
}

/**
 * Formats AI responses with code/equation blocks, headings, bold spans, and lists.
 */
export function RichAiMessageText({ content }: RichAiMessageTextProps) {
  const segments = content.split(/(```[\s\S]*?```)/g).filter(Boolean);

  return (
    <View style={styles.root}>
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const codeBody = segment.replace(/^```[^\n]*\n?/, '').replace(/```$/, '').trim();
          return (
            <View key={`code-${segIdx}`} style={styles.codeBlock}>
              <Text selectable style={styles.codeText}>
                {codeBody}
              </Text>
            </View>
          );
        }

        const lines = segment.split('\n');
        return (
          <View key={`txt-${segIdx}`} style={styles.textBlock}>
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <View key={`sp-${lineIdx}`} style={styles.spacer} />;

              if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
                const heading = trimmed.replace(/^#+\s*/, '');
                return (
                  <Text key={`h-${lineIdx}`} selectable style={styles.heading}>
                    {heading}
                  </Text>
                );
              }

              const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
              return (
                <Text key={`p-${lineIdx}`} selectable style={styles.bodyLine}>
                  {parts.map((part, pIdx) => {
                    if (part.startsWith('**') && part.endsWith('**')) {
                      return (
                        <Text key={pIdx} style={styles.bold}>
                          {part.slice(2, -2)}
                        </Text>
                      );
                    }
                    if (part.startsWith('`') && part.endsWith('`')) {
                      return (
                        <Text key={pIdx} style={styles.inlineCode}>
                          {part.slice(1, -1)}
                        </Text>
                      );
                    }
                    return <Text key={pIdx}>{part}</Text>;
                  })}
                </Text>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 8,
  },
  textBlock: {
    gap: 4,
  },
  spacer: {
    height: 4,
  },
  heading: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 14,
    marginTop: 4,
  },
  bodyLine: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  bold: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyBold,
  },
  inlineCode: {
    color: THEME.colors.purpleGlow,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    backgroundColor: 'rgba(129, 43, 219, 0.18)',
  },
  codeBlock: {
    backgroundColor: '#0A0812',
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 12,
  },
  codeText: {
    color: THEME.colors.silver,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 12.5,
    lineHeight: 19,
  },
});
