# Исходники айдентики Volna

Здесь лежит всё, из чего собираются SVG/PNG/ICO бренда. Все растровые ассеты
генерируются из вектора — никаких внешних картинок и шрифтовых зависимостей
в готовых файлах нет.

| Файл | Роль |
|---|---|
| `make_mark.py` | Дизайн-исходник знака: лента переменной толщины по сплайну (гребень → впадина-«v» → гребень), RDP-упрощение, сглаживание в кривые Безье и центрирование в 128×128. Пишет `mark.json`. |
| `mark.json` | Итоговый контур знака (`path`) и его bbox — единственный источник формы для всех ассетов. |
| `svgtext.mjs` | Типографика: Onest WOFF2 (`@fontsource-variable/onest`) → SVG-контуры через fontkit. Взвешивание — обводка в цвет заливки (fontkit 2.0.4 не инстанцирует вариативные WOFF2). |
| `build_assets.py` | Сборщик: пишет SVG-локапы/фавикон, рендерит PNG через `resvg`, собирает многоразмерный ICO (Pillow), генерирует banner/social-preview/сплэши. |
| `build/` | Промежуточные SVG баннера, сплэша и иконок (удобно править вручную и перерисовывать). |
| `validate_assets.py` | Проверки: наличие/размеры/альфа PNG, ICO (заголовок + все 7 кадров), XML и viewBox SVG, отсутствие `<text>`/внешних ссылок, безопасная зона foreground. |
| `qa_sheet.py` | Контактный лист для визуальной проверки (рендерит все ассеты в контексте → `tmp/qa_sheet.png`). |

## Пересборка

```bash
python docs/brand/src/make_mark.py        # (опционально) пересчитать контур знака
python docs/brand/src/build_assets.py     # все ассеты; можно: brand | favicon | windows | capacitor | docs
python docs/brand/src/validate_assets.py  # проверки
python docs/brand/src/qa_sheet.py         # визуальный QA-лист
```

Зависимости: Python + Pillow, `tools/resvg/resvg.exe` (рендер SVG → PNG), Node.js
и fontkit из локальной установки DeepSeek Harness. Пути к Node/resvg можно
переопределить переменными `VOLNA_NODE` и `VOLNA_RESVG`; путь к fontkit — `VOLNA_FONTKIT`.
Node-скрипт `svgtext.mjs` сам находит Onest в `volna/node_modules`.

## Заметки

- `make_mark.py` можно запускать отдельно: `mark.json` детерминирован.
- Толщина ленты — профиль `PROFILE` в `make_mark.py`; форма — `POINTS`. После правок
  пересоберите `mark.json` и все ассеты, затем проверьте 16 px (фавикон) и 1024 px.
- ICO собирается из отдельных рендеров `resources/icon.png`-дизайна на 16/24/32/48/64/128/256,
  а не масштабированием одного PNG — мелкие кадры остаются резкими.
- `qa_sheet.py` и `validate_assets.py` пишут временные файлы в `tmp/` (в `.gitignore`).
