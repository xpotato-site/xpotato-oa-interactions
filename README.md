# 直交表の交互作用列

2水準直交表の2列を掛け、どの列と重なるか調べる学習向けツール。既定の L16 では、A=列3・D=列9 から列10を確かめられる。割付欄に `A=3, D=9, B=10` と入れると衝突を表示する。`A×D=10` の登録だけなら衝突とはしない。

- **生成**：番号付き L8 / L16。XORの結果と実際の符号列の積を表示。
- **貼付**：任意の 2水準直交表（4〜64実験行、2列以上・行数未満）。1/2 または ±1、タブ・空白・カンマ区切り。先頭行の見出し／先頭列の実験番号を除外できる。引用符付き複雑CSVは対象外。
- **結果**：一致・逆符号・なし、割付衝突や登録違い、行別の証拠。効果量、最良の割付や実験の最適化は扱わない。

## ビルドと検証

```sh
node scripts/build.mjs
node scripts/build.mjs --check
node --test tests/model.test.mjs
python3 -m http.server 8242 --directory dist
```

HTTP配下で `dist/` を開く（外部通信・保存なし）。静的サブパスも可。プレビュー専用 `noindex`、未公開。NodeやPlaywrightはビルド／検証のみ。Chromium回帰は Playwright インストール後に `node tests/browser.cjs`（必要に応じて `PLAYWRIGHT_PATH`・`CHROME_BIN`・画像出力用 `EVIDENCE_DIR`）。

- 8件のモデルテスト：L8/L16全126列ペア、入替、逆転、欠落、非直交、誤型、割付重複と衝突。
- Chromium 320/390/736/737/1024px、暗色、キーボード、長い見出し、横はみ出しなし。Safari／実機／スクリーンリーダー未確認。
- 数学・表示の契約：[ADR](docs/adr/0001-numbered-vs-pasted.md)。別作業でも使える [照合スキル案](docs/skills/check-two-level-oa/SKILL.md) は未登録・未公開。
- 次の候補：部分相関を含む「割付全体の照合表」を読み取り専用で出す。効果推定とは分け、推定可能性の監査を追加するなら別ADRでモデル行列・必要な交互作用を明示する。
