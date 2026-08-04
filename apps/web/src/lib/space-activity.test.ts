import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spaceLastActivity, sortSpacesByActivity } from './space-activity.ts';
import type { Space, Page } from '@/lib/types';

function makeSpace(id: string, createdAt: string): Space {
  return {
    id,
    name: id,
    slug: id,
    description: null,
    allowSharing: false,
    ownerId: 'u1',
    createdAt,
  };
}

// Page 里的字段较多，这里只构造参与计算所需的字段
function makePage(
  spaceId: string,
  createdAt: string,
  updatedAt: string,
  id = `${spaceId}-p`,
): Page {
  return {
    id,
    spaceId,
    parentId: null,
    title: id,
    icon: null,
    content: null,
    contentText: null,
    rank: 0,
    createdById: 'u1',
    createdAt,
    updatedAt,
    deletedAt: null,
    deletedById: null,
  };
}

const T0 = '2024-01-01T00:00:00.000Z';
const T1 = '2024-02-01T00:00:00.000Z';
const T2 = '2024-03-01T00:00:00.000Z';
const T3 = '2024-04-01T00:00:00.000Z';

test('无页面时，返回空间自身的创建时间', () => {
  const s = makeSpace('s1', T2);
  assert.equal(spaceLastActivity(s, []), new Date(T2).getTime());
});

test('有页面时，返回页面最新更新时间', () => {
  const s = makeSpace('s1', T0);
  const pages = [
    makePage('s1', T1, T1),
    makePage('s1', T2, T2),
    makePage('s1', T0, T0),
  ];
  // 最新更新时间为 T2
  assert.equal(spaceLastActivity(s, pages), new Date(T2).getTime());
});

test('页面更新时间取最大值（多页面）', () => {
  const s = makeSpace('s1', T0);
  const pages = [
    makePage('s1', T1, T1, 'a'),
    makePage('s1', T3, T3, 'b'), // 最新
    makePage('s1', T2, T2, 'c'),
  ];
  assert.equal(spaceLastActivity(s, pages), new Date(T3).getTime());
});

test('页面缺少 updatedAt 时回退到 createdAt', () => {
  const s = makeSpace('s1', T0);
  // 直接传入只有 createdAt 的“脏”页面对象（updatedAt 为空串）
  const pages = [
    {
      ...makePage('s1', T1, T1, 'a'),
      updatedAt: '',
    },
  ];
  assert.equal(spaceLastActivity(s, pages), new Date(T1).getTime());
});

test('只统计属于该空间的页面，忽略其它空间', () => {
  const s1 = makeSpace('s1', T0);
  const others = [
    makePage('s2', T3, T3, 'x'), // 属于 s2，应被忽略
    makePage('s3', T3, T3, 'y'),
  ];
  assert.equal(spaceLastActivity(s1, others), new Date(T0).getTime());
});

test('sortSpacesByActivity 按活跃时间倒序排列', () => {
  const sOld = makeSpace('sOld', T0); // 无页面 → 用创建时间 T0
  const sNew = makeSpace('sNew', T0);
  const sMid = makeSpace('sMid', T0);

  const pages: Page[] = [
    makePage('sNew', T3, T3), // 最新
    makePage('sMid', T2, T2), // 中间
  ];

  const sorted = sortSpacesByActivity([sOld, sNew, sMid], pages);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['sNew', 'sMid', 'sOld'],
  );
});

test('排序稳定：活跃时间相同的空间保持原相对顺序无关（仅按时间比较）', () => {
  // 两个空间都没有页面，活跃时间都等于各自创建时间
  const a = makeSpace('a', T1);
  const b = makeSpace('b', T2);
  const sorted = sortSpacesByActivity([a, b], []);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['b', 'a'],
  );
});
