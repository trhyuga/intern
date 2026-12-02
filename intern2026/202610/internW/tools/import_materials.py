#!/usr/bin/env python3
"""ユーザー提供の英語資料（語彙・熟語・不規則動詞）を、このゲームのデータ js/data/words.js に作り直す。

使い方:  python3 -I tools/import_materials.py <資料のフォルダ> js/data/words.js

- 資料のユニット割り当ては教科書（NEW HORIZON 2025年度版）と順番が違うため使わない。
  語の「学年」「品詞」「カテゴリ」「難しさ（★）」だけを使い、ユニットへの割り当ては
  このゲームの UNIT_CATS（公式の年間指導計画の題材をもとに作った表）で決める。
- 同じ語が複数の学年にあるときは、いちばん早い学年のものを残す。
- 生の資料ファイルはリポジトリに入れない（このスクリプトの出力だけを入れる）。
"""
import csv, json, sys, os, re

src, out = sys.argv[1], sys.argv[2]
GR = {'Elementary': 'E', 'JHS_1': '1', 'JHS_2': '2', 'JHS_3': '3'}
ORDER = {'E': 0, '1': 1, '2': 2, '3': 3}

def rows(name):
    with open(os.path.join(src, name), encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

words, seen = [], {}
for r in rows('all_grades_vocabulary_1600_master.csv'):
    en, ja = r['en'].strip(), r['jp'].strip()
    if not en or not ja:
        continue
    g = GR.get(r['grade'], '3')
    key = en.lower()
    lv = int(r.get('level_num') or 1)
    item = [en, ja, r['pos'].strip(), r['category'].strip(), lv, g]
    if key in seen:
        old = words[seen[key]]
        if ORDER[g] < ORDER[old[5]]:
            words[seen[key]] = item
        continue
    seen[key] = len(words)
    words.append(item)

idioms = [[r['idiom'].strip(), r['jp'].strip(), r['category'].strip(), GR.get(r['introduced_grade'], '2'), int(r.get('level_num') or 1)]
          for r in rows('jhs_idioms_50_master.csv')]
irregular = [[r['base'].strip(), r['past'].strip(), r['past_participle'].strip(), r['jp'].strip(), GR.get(r['introduced_grade'], '2')]
             for r in rows('all_grades_irregular_verbs_master.csv')]

js = ['// 自動生成：tools/import_materials.py（ユーザー提供の資料を再編成）。手で直さない',
      '// W: [英語, 日本語, 品詞, カテゴリ, 難しさ1-3, 学年 E/1/2/3]',
      'export const W = ' + json.dumps(words, ensure_ascii=False, separators=(',', ':')) + ';',
      '// 熟語: [英語, 日本語, カテゴリ, 学年, 難しさ]',
      'export const IDIOMS = ' + json.dumps(idioms, ensure_ascii=False, separators=(',', ':')) + ';',
      '// 不規則動詞: [原形, 過去形, 過去分詞, 日本語, 学年]',
      'export const IRREG = ' + json.dumps(irregular, ensure_ascii=False, separators=(',', ':')) + ';', '']
with open(out, 'w', encoding='utf-8') as f:
    f.write('\n'.join(js))
print(f'words {len(words)} idioms {len(idioms)} irregular {len(irregular)} -> {out}')
