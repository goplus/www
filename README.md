# https://xgo.dev

[![LICENSE](https://img.shields.io/github/license/goplus/www.svg)](https://github.com/goplus/www/blob/master/LICENSE)
[![Website CI](https://github.com/goplus/www/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/goplus/www/actions/workflows/ci.yml)
[![Go Report Card](https://goreportcard.com/badge/github.com/goplus/www)](https://goreportcard.com/report/github.com/goplus/www)
[![GitHub release](https://img.shields.io/github/v/tag/goplus/www.svg?label=release)](https://github.com/goplus/www/releases)
[![Coverage Status](https://codecov.io/gh/goplus/www/branch/master/graph/badge.svg)](https://codecov.io/gh/goplus/www)

The bilingual XGo website lives in `goplus.org/`. To run it locally or check a documentation change, see the [website README](goplus.org/README.md).

## Go playground

The Go playground runs XGo programs. Use the Go version specified in [go.mod](go.mod). From the repository root, run the following commands.

```sh
go install ./playground
go test -race ./playground/...
```

On the migration baseline (`7d2c0a2`), Go 1.27.4 reports vet errors for the deliberately malformed names in [the test discovery fixtures](playground/sandbox_test.go).
Running `go test -vet=off -race ./playground` also exposes outdated expectations for [formatter output](playground/fmt_test.go) and [implicit filenames](playground/txtar_test.go). The file-splitting test expects `prog.go`, while the playground produces `prog.xgo`.
