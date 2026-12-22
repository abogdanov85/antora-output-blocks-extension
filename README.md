# Antora Output Blocks Extension

Adds dedicated output block styling and optional hover/corner labels to [Antora](https://antora.org) sites for AsciiDoc documentation (such as REPL output, SQL query results, or notebook cell outputs).

## Usage

Install it into your playbook project, pinned to a commit or tag:

```console
$ npm i github:abogdanov85/antora-output-blocks-extension#<commit-sha>
```

or

```console
$ npm i github:abogdanov85/antora-output-blocks-extension#main
```

Register it in your playbook:

```yaml
antora:
  extensions:
    - antora-output-blocks-extension
```

## Configuration

All keys are optional:

```yaml
antora:
  extensions:
    - require: antora-output-blocks-extension
      role: output                       # block style/role name to treat as an output block (default: "output")
      label: output                      # hover/corner label text; set to false to disable (default: "output")
      background_color: seashell         # background color for output blocks (default: "seashell")
      inject_css: true                   # publish default stylesheet into the site catalog (default: true)
      css_path: _/css/output-block.css   # output path for generated stylesheet (default: "_/css/output-block.css")
```

## Authoring in AsciiDoc

Use `[output]` directly above a listing (`----`) or literal (`....`) block:

```asciidoc
[output]
----
First batch: 500000 rows
Read: 6001215 rows
----
```

```asciidoc
[output]
....
+--------+----------+
| number | name     |
+--------+----------+
| 6      | Saturday |
| 7      | Sunday   |
+--------+----------+
....
```

## Requirements

* Antora 3 (`@antora/content-aggregator` / `@antora/logger` peer API)
* Asciidoctor core (`@asciidoctor/core`)

## Development

```shell
$npm install
$ npm test
```