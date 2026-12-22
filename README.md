# Antora Output Blocks Extension

Adds dedicated output block styling and configurable labels to [Antora](https://antora.org) sites for [AsciiDoc](https://asciidoc.org) documentation.

## How It Works

* Registers `asciidoctor-extension.js` during `playbookBuilt` and exposes `output-blocks-role`, `output-blocks-label`, and `output-blocks-background-color` as AsciiDoc attributes.
* Generates and publishes a stylesheet (default `_/css/output-block.css`) with sanitized background colors and rules scoped to `output`, `.output-block`, and any configured `role`.
* Injects `.source-toolbox` (label + copy button with `Copied` feedback) into matching listing and literal blocks, and appends the clipboard script before `</body>` if not already present.

## Example screenshots

Output blocks with `seashell` background color after standard code blocks:

> ![example 1](images/screen_1.png)

Output block with `"#fefefe"` background color after standard code block:

> ![example 2](images/screen_2.png)


## Usage

Run the install command inside an existing Antora playbook project (where `package.json` already exists), pinned to a tag or commit SHA:

```console
$ npm i github:abogdanov85/antora-output-blocks-extension#main
```

or

```console
$ npm i github:abogdanov85/antora-output-blocks-extension#<commit-sha>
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
      background_color: seashell         # background color for output blocks (named color, #hex, rgb/rgba/hsl/hsla, or var(--...), default: "seashell")
      inject_css: true                   # publish default stylesheet into the site catalog (default: true)
      css_path: _/css/output-block.css   # output path for generated stylesheet (default: "_/css/output-block.css")
```

## Authoring in AsciiDoc

Use `[output]` (or your configured `role`, e.g. `[result]`) directly above a listing (`----`) or literal (`....`) block:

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

* Antora 3
* Asciidoctor core (`@asciidoctor/core`)

## Development

Clone the repository and run the test suite inside the cloned directory:

```shell
$ git clone https://github.com/abogdanov85/antora-output-blocks-extension.git
$ cd antora-output-blocks-extension
$ npm install
$ npm test
```