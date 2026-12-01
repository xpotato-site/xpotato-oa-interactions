# ADR 0001: 番号付き生成と実データの照合を分離する

**状態:** 採用（レビュー候補、未公開）

## 定義と検証方法
実験行に r ∈ GF(2)^k を全割当し、列 c（1..2^k−1）の符号を (−1)^(r・c) とする。c は列番号と同じ2進ビットマスク。標準生成の行順は位数に応じて実験行番号のビットを反転させ、L8/L16で参照カタログと同じ向きにする。内積は mod 2。任意の2列の積は c XOR d の符号列。生成器は式で表を作り、結果の判定自体は取り込んだ場合と同じ実値照合を使う。番号検算は生成モードのみ表示する。

貼付では4の倍数行（4〜64）、2列以上・列数<行数、表全体で 1/2 か ±1 のいずれか。列平均0かつ異なる列どうしの内積0を確認する。これは2水準の各2列の4組合せが同数であることと同値。先頭行・先頭列の除外は利用者が明示し、貼付時に推測しない。数値範囲・区切りの不正を報告し、入力や設定が変更されたら旧結果を隠す。

積ベクトル C=cᵢ×cⱼ と照合列 x の全行一致を同符号の完全交絡、全行不一致を逆符号の完全交絡とする。該当列がなくても partial aliasing や、複数説明変数の線形組み合わせによる非推定性を否定しない。Paley構成の非正則L12のテストは、完全一致なしと絶対相関1/3が共存する事例。L12を自動生成対象にはしない。

割付は単英字の因子と二因子交互作用の予約メタデータであり、表セル値とは分離する。ADとDAは同じ。選択列に一意の主効果名がある場合だけ対象名を推論する。その交互作用の登録と他の割付を分け、別の登録先エラーを明記する。既割付全体の設計監査や効果量計算を目的としない。

## 出典
- [Minitab, Catalogue of Taguchi designs](https://support.minitab.com/en-us/minitab/help-and-how-to/statistical-modeling/doe/supporting-topics/taguchi-designs/catalogue-of-taguchi-designs/): L8 (2^7)/L16 (2^15) の形・番号規約と照合。
- [Minitab, Interactions and interaction tables in Taguchi designs](https://support.minitab.com/en-us/minitab/help-and-how-to/statistical-modeling/doe/supporting-topics/taguchi-designs/interactions-and-interaction-tables/): L8/L16の参照表と L16 の列3×列9→10。手元の列順の証拠には代用しない。
