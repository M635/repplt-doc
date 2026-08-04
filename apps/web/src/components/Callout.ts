import { Node, mergeAttributes } from '@tiptap/core';

// repplt-doc 风格的「标注/Callout」块：左侧 emoji + 右侧可编辑内容
export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'inline*',
  defining: true,

  addAttributes() {
    return {
      emoji: {
        default: '💡',
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes, node }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'callout',
        'data-emoji': node.attrs.emoji,
        class: 'callout',
      }),
      0,
    ];
  },
});
