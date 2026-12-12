# データベースの設計（下書き）

表を作る SQL：migrations/0001_init.sql（Cloudflare D1。名前 tenant-portal-db、コードからは DB）

## この文書の読み方
- まず「あなたに確かめてほしいこと」と「テーブルの一覧」を読んでください。
- 列の表は、「列の名前」と「何を入れるか」だけを見れば十分です。
- 「細かい決まり」は Section 4.3 で学びます。今は読み飛ばしてかまいません。

## あなたに確かめてほしいこと
MVP のストーリーごとに、アプリが覚えておくものと、それを入れる場所をまとめました。足りないデータがないかを確かめてください。

| ストーリー | 覚えておくもの | テーブルと列 |
|---|---|---|
| 1 ログイン | ビルの名前 | buildings.name |
| 1 ログイン | ログインのコード（そのままではなく、ハッシュにしたもの） | buildings.access_code_hash |
| 1 ログイン | どのビルの人がログインしているか | sessions.id、sessions.building_id |
| 1 ログイン | ログインの期限 | sessions.expires_at |
| 2 マニュアルを探す | ビルごとのマニュアルのページ番号・題・本文 | manual_pages.building_id、page、title、content |
| 3 質問と回答 | 質問の文（個人情報を置き換えたあと） | inquiries.question |
| 3 質問と回答 | AI の回答・分類 | inquiries.answer、inquiries.category |
| 3 質問と回答 | 根拠のページ番号 | inquiries.source_page |
| 3 質問と回答 | マニュアルにないときの文に入れる、ビルの名前と電話番号 | buildings.name、buildings.center_phone |
| 4 緊急の表示 | 緊急度 | inquiries.urgency |
| 4 緊急の表示 | 管理センターの電話番号 | buildings.center_phone |

足りないものがあれば、テーブルか列を足すように頼んでください。

## テーブルの一覧
- **buildings**：ビルの名前、ログインのコード（ハッシュ）、管理センターの電話番号
- **sessions**：ログインしている人が、どのビルの人か。ログインの期限
- **manual_pages**：ビルごとのマニュアルの、ページ番号・題・本文
- **faqs**：ビルごとのよくある質問と答え。MVP の画面では使いませんが、見本のデータが入れるので作ります
- **inquiries**：届いた質問と、AI の回答・緊急度・分類・根拠のページ

## テーブルごとの列
### buildings
| 列の名前 | 何を入れるか | 例 |
|---|---|---|
| id | ビルの番号 | 1 |
| name | ビルの名前 | 有楽町Aビル |
| access_code_hash | ログインのコードを、元に戻せない文字列（ハッシュ）にしたもの | 3f9a…（64文字） |
| center_phone | 管理センターの電話番号 | 03-0000-0000 |

### sessions
| 列の名前 | 何を入れるか | 例 |
|---|---|---|
| id | ログインごとに作る、推測できない文字列 | 9b1c…（ランダム） |
| building_id | どのビルのものか（buildings の id） | 1 |
| created_at | ログインした日時 | 2026-12-12 09:30:00 |
| expires_at | ログインの期限（SESSION_DAYS の日数後） | 2027-01-11 09:30:00 |

### manual_pages
| 列の名前 | 何を入れるか | 例 |
|---|---|---|
| id | ページの行の番号 | 3 |
| building_id | どのビルのものか（buildings の id） | 1 |
| page | マニュアルのページ番号 | 3 |
| title | ページの題 | 空調時間 |
| content | ページの本文 | ■空調時間 ＜事務所＞ 平日 9:00〜18:00 … |

### faqs
| 列の名前 | 何を入れるか | 例 |
|---|---|---|
| id | よくある質問の番号 | 1 |
| building_id | どのビルのものか（buildings の id） | 1 |
| category | 分類 | 空調 |
| question | 質問 | 土曜日も空調は使えますか？ |
| answer | 答え | 事務所の空調は、土曜日は9:00〜15:00です。 |
| views | 見られた回数 | 0 |

### inquiries
| 列の名前 | 何を入れるか | 例 |
|---|---|---|
| id | 質問の番号 | 1 |
| building_id | どのビルのものか（buildings の id） | 1 |
| session_id | どのログインから来た質問か（sessions の id） | 9b1c… |
| question | 質問の文（氏名・電話番号・部屋番号は置き換えたあと） | [部屋番号]の空調が止まりました |
| answer | AI の回答 | はい、使えます。事務所の空調は、土曜日は9:00〜15:00です。 |
| urgency | 緊急度（high・medium・low） | low |
| category | 分類（空調／ゴミ／入退館／停電／共用施設／駐輪場／その他） | 空調 |
| source_page | 根拠のページ番号（無いときは空） | 3 |
| resolved | 解決したか（1 か 0） | 0 |
| created_at | 質問が届いた日時 | 2026-12-12 09:31:05 |

## 表どうしの関係

```mermaid
erDiagram
  buildings ||--o{ sessions : "ログイン"
  buildings ||--o{ manual_pages : "マニュアル"
  buildings ||--o{ faqs : "よくある質問"
  buildings ||--o{ inquiries : "質問"
  sessions ||--o{ inquiries : "そのログインからの質問"
  buildings {
    INTEGER id
    TEXT name
    TEXT access_code_hash
    TEXT center_phone
  }
  sessions {
    TEXT id
    INTEGER building_id
    TEXT created_at
    TEXT expires_at
  }
  manual_pages {
    INTEGER id
    INTEGER building_id
    INTEGER page
    TEXT title
    TEXT content
  }
  faqs {
    INTEGER id
    INTEGER building_id
    TEXT category
    TEXT question
    TEXT answer
    INTEGER views
  }
  inquiries {
    INTEGER id
    INTEGER building_id
    TEXT session_id
    TEXT question
    TEXT answer
    TEXT urgency
    TEXT category
    INTEGER source_page
    INTEGER resolved
    TEXT created_at
  }
```

## 細かい決まり（今は読まなくてよい）
- 型：数は INTEGER、文字は TEXT。日時は TEXT（`datetime('now')` の形）、真偽は INTEGER（0 か 1）。
- 主キー（1行を見分ける番号）：どの表も `id`。sessions だけは推測されないよう TEXT。
- 外部キー（ほかの表の行を指す列）：building_id は buildings(id) を、inquiries.session_id は sessions(id) を指す。
- 空（NULL）を許す列：buildings.center_phone、inquiries の session_id・answer・urgency・category・source_page。ほかは必ず入れる。
- 既定の値：created_at は登録した日時、faqs.views と inquiries.resolved は 0。
- 制約：buildings.access_code_hash は重ならない（UNIQUE）。inquiries.urgency は high・medium・low のどれか（CHECK）。
- 索引（探すのを速くする目次）：sessions・manual_pages・faqs・inquiries の building_id と、inquiries.session_id。データは、いつも building_id で絞る。
- 個人情報：
  - access_code_hash には、コードを SHA-256 でハッシュにしたものだけを入れる。コードそのものは保存しない。
  - inquiries.question には、氏名・電話番号・部屋番号を「[氏名]」「[電話番号]」「[部屋番号]」に置き換えたあとの文を入れる。
- 2回目のイテレーションで使う表や列は、作る機能を決めてから、新しいマイグレーションで足す。

## 設計の理由（書きたければ）
- inquiries に building_id を残す：session_id は空になることがあり、ログインの記録が消えても、どのビルの質問かが分かるようにするため。ほかの表と同じく building_id で絞れるようにするためでもある。
