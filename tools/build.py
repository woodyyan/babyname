"""重建 index.html：shell_head + 引擎脚本 + ui_script + 字库数据。
引擎脚本从 app_template.html 的第一个 <script> 块提取（幂等）。
用法：python3 tools/build.py
"""
import re
from pathlib import Path

here = Path(__file__).parent
root = here.parent
tpl = (here / 'app_template.html').read_text()
engine = re.search(r'<script>(.*?)</script>', tpl, re.S).group(1)
head = (here / 'shell_head.html').read_text()
ui = (here / 'ui_script.js').read_text()
data = (here / 'hanzi_data_snippet.js').read_text()

template = head + '\n<script>\n' + engine + '\n</script>\n\n<script>\n' + ui + '\n</script>\n</body>\n</html>\n'
(here / 'app_template.html').write_text(template)
page = template.replace('/*__HANZI_DATA_SNIPPET__*/', data)
(root / 'index.html').write_text(page)
print('index.html', len(page.encode()), 'bytes;', len(re.findall(r'<script>', page)), 'scripts')
