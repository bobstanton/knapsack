# Knapsack

Preview [Knap](https://knap.md/) templates and create notes from forms or SQL queries.

## Test a template

Save this template as `Templates/Recipe.knap`.

````markdown
---
{{ author | wikilink | yaml_property:"author" }}
{{ servings | yaml_property:"servings" }}
{{ url | yaml_property:"source" }}
---

{{ title | h1 }}

{{ description | blockquote }}

## Ingredients

{{ ingredients | table:("Ingredient", "Quantity") }}

## Instructions

{{ instructions | list:numbered }}
````

Add a `knapsack` block to a note.

````markdown
```knapsack
template: Templates/Recipe.knap
data:
  author: Eric Kim
  servings: 8
  url: https://example.com/gochujang-cookies
  title: Gochujang caramel cookies
  description: Chewy sugar cookies with a ribbon of spicy caramel.
  ingredients:
    - [Unsalted butter, 1/2 cup]
    - [Dark brown sugar, 1/4 cup]
    - [Gochujang, 1 tablespoon]
    - [All-purpose flour, 1 1/2 cups]
  instructions:
    - Mix the caramel ingredients until smooth.
    - Make and chill the cookie dough.
    - Swirl in the caramel, shape, and bake.
```
````

![The right pane switches from the knapsack block to the recipe preview. The list:numbered filter numbers the instructions.](images/template.svg)

## Create a note from a form

Set `fields` for inputs and `data` for defaults. Knapsack names the note after `title` or `name`. If the file exists, Knapsack appends a number.

````markdown
```knapsack
template: Templates/Recipe.knap
outputFolder: Recipes
data:
  servings: 8
fields:
  title: text
  author: text
  servings: number
  url: text
  description: text
  instructions: list
```
````

![The author field suggests Eric Kim. The new Lemon bars note opens in the Recipes folder.](images/create-note.svg)

### Field types

Append `*` to a field name to require a value, as in `title*: text`. Empty required fields prevent copying and note creation.

| Field type               | Input                                     |
| ------------------------ | ----------------------------------------- |
| `text`                   | One line of text                          |
| `number`                 | A number                                  |
| `checkbox`               | A toggle                                  |
| `date`                   | A date picker                             |
| `list`                   | One input per item                        |
| `note`                   | A note name                               |
| `notes`                  | Comma-separated note names                |
| `json`                   | JSON text for a table or named values     |
| `[first, second, third]` | A dropdown with the first choice selected |

### Field suggestions

`text` and `list` suggest values from the property with the same name. Specify another property after the type. The `tags` field also suggests tags from note text.

````markdown
```knapsack
template: Templates/Recipe.knap
fields:
  author: text                # values of the author property
  stars: text Rating          # values of the Rating property
  course: list Meal type      # property names may contain spaces
  tags: list                  # tags from properties and from note text
```
````

`note` and `notes` suggest note names from the vault. A folder after the type limits suggestions to that folder and its subfolders, as in `author: note People`.

## Create notes from a query

Enable [VaultQuery](https://community.obsidian.md/plugins/vaultquery) 1.5.0 or later. Each row needs a `title` or `name` for the file name. Non-null column values override `data` defaults.

The `recipes.ingredients` column must contain a JSON array of ingredient and quantity pairs, such as `[["Unsalted butter", "1/2 cup"], ["Gochujang", "1 tablespoon"]]`.

````markdown
```knapsack
template: Templates/Recipe.knap
outputFolder: Recipes
fields:
  title*: text
  ingredients: json
  instructions: list
query: |
  SELECT name AS title, author, servings,
    ingredients, steps AS instructions
  FROM recipes
```
````

Batch creation includes all ready rows, even when a filter hides some of them. Rows with duplicate file names, missing required values or template errors are skipped.

![The preview shows Plum cake. The batch creates three notes and skips the existing Ginger snaps note.](images/query.svg)

### Existing notes

`existingFile: skip` leaves existing notes unchanged. **`existingFile: overwrite` replaces the entire contents of matching notes** for both individual and batch writes.

### Query fields

With `query`, `fields` converts column values without displaying a form. An asterisk requires a value in each row.

| Field type | Accepted values                                                    |
| ---------- | ------------------------------------------------------------------ |
| `list`     | A JSON array or one item per line. Empty text gives an empty list. |
| `notes`    | The same formats as `list`, plus comma-separated names             |
| `json`     | JSON text for a table or named values                              |
| `number`   | A number or numeric text                                           |
| `checkbox` | `1`, `true` or `yes` for a checked value                           |

## Block settings

| Setting        | Description                                                                                                | Examples                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `template`     | Vault path or wikilink to the Knap file                                                                    | `Templates/Recipe.knap`                    |
| `data`         | Template variables and field defaults, entered directly or read from a note's properties                   | `{servings: 8}`, `"[[Lemon bars]]"`        |
| `render`       | Format the preview as Markdown. Copying and saving always use the source.                                  | **`false`**, `true`                        |
| `preview`      | Show the generated Markdown                                                                                | **`true`**, `false`                        |
| `fields`       | Input types for a form or column types for a query                                                         | `{author: text}`                           |
| `outputFolder` | Destination for new notes. Knapsack creates missing folders and enables note creation even without fields. | `Recipes`                                  |
| `query`        | SQL statement that returns one row per note                                                                | [Recipe query](#create-notes-from-a-query) |
| `existingFile` | [Handling of matching files in query results](#existing-notes)                                             | **`skip`**, `overwrite`                    |

## Styling

| Selector                               | Part                                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `.knapsack-block`                      | The whole block                                                                                |
| `.knapsack-form`                       | The inputs and buttons                                                                         |
| `.knapsack-field`                      | One field's row, with `data-field` (its name), `data-type`, and `data-required`                |
| `.knapsack-missing`                    | A required field left empty                                                                    |
| `.knapsack-actions`                    | The row of buttons                                                                             |
| `.knapsack-preview`                    | The generated Markdown and any messages                                                        |
| `.knapsack-error`, `.knapsack-warning` | Message blocks                                                                                 |
| `.knapsack-query`                      | A block with a `query`                                                                         |
| `.knapsack-query-filters`              | The buttons that choose which rows are listed; each `.knapsack-query-filter` has `data-status` |
| `.knapsack-query-list`                 | The list of rows; each `.knapsack-query-row` has `data-status`                                 |
| `.knapsack-query-current`              | The selected note path, copy button and refresh button                                         |
| `.knapsack-query-actions`              | The create buttons                                                                             |

## Network requests

Knapsack makes no network requests.

## Dependencies

| Library                                                                | Purpose                                                  |
| ---------------------------------------------------------------------- | -------------------------------------------------------- |
| [knap](https://github.com/obsidianmd/knap)                             | Template rendering and syntax highlighting               |
| [monkey-around](https://github.com/pjeby/monkey-around)                | Opening `.knap.md` files in the template editor          |
| [obsidian-file-view](https://github.com/bobstanton/obsidian-file-view) | Template editor panes                                    |
| [vaultquery](https://github.com/bobstanton/vaultquery)                 | SQL queries, live results, highlighting and autocomplete |

Template suggestions and delimiter pairing come from the [Knap playground](https://github.com/obsidianmd/knap/tree/main/website/src/lib).
