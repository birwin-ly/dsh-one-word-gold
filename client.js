// @built-from-src sha256:ecdcb1e7b0be5c13821de666e5e21490fa75af94d171b070724b9433aa9e0d36
/**
 * OneWordGold (一字千金) — one client plugin that carries three surfaces:
 *
 *   1. Find in conversation: a header magnifier and a search panel that scans
 *      the rendered transcript and paints hits with the CSS Custom Highlight API.
 *   2. Account balance at the sidebar account launcher's right edge (¥ first,
 *      two decimals, refreshed on a timer and after a turn settles).
 *   3. Cost: the rail hover bubble's top-right ¥ for that turn, and the newest
 *      completed turn's conversation total.
 *
 * Each part below is the verbatim body of a previously verified single-purpose
 * module, wrapped in its own closure; only the wrapper and apply() are merged.
 */
window.__ModuleLoader__.load({
  id: 'dsh-one-word-gold',
  factory(require) {
    const parts = [];

    // ===== 功能开关：设置页「一言千金」的纵列开关 =====
    // 每个开关控制一个功能模块；父开关关闭时，其子开关一并失效。
    // 状态存在 localStorage（按浏览器），改动即时生效，无需刷新。
    const FLAGS_KEY = 'one-word-gold:flags:v1';
    const FLAG_DEFAULTS = {
      search: true,
      exportTxt: true,
      fontScale: true,
      sidebarNoScale: false,
      stairNoScale: false,
      balance: true,
      balanceLeft: true,
      balanceStair: true,
      deleteSession: true,
      pageControl: true,
      hideTopEdit: false,
    };
    // ── 文案（8 种语言）───────────────────────────────────────────────────
    // 语言取自 <html lang>，取不到用 navigator.language；未覆盖的语言回退英文，
    // 再回退中文。新增语言只需往 TEXT 里加一份同键的表。
    const TEXT = {
      zh: {
        'section.title': '一言千金',
        'section.intro': '开关即时生效，无需刷新；父项关闭时，其下的子项一并停用。点标题可展开说明。',
        'flag.search.title': '查找',
        'flag.search.hint': '点开搜索框后：↑ ↓ 逐条跳转，鼠标滚轮在命中项之间定位。',
        'flag.exportTxt.title': '导出 TXT',
        'flag.exportTxt.hint': '把当前会话里的命令与模型回复，按时间顺序导出成 TXT，落在工作区根目录。',
        'flag.fontScale.title': '字体缩放',
        'flag.fontScale.hint': 'Ctrl+= 放大、Ctrl+- 缩小、Ctrl+0 复位；下面两项决定哪些区域不跟着缩放。',
        'flag.sidebarNoScale.title': '侧边栏不缩放',
        'flag.sidebarNoScale.hint': '会话列表保持原始字号，只放大右侧正文。',
        'flag.stairNoScale.title': '右侧阶梯不缩放',
        'flag.stairNoScale.hint': '右侧对话阶梯与气泡保持原始字号。',
        'flag.balance.title': '余额',
        'flag.balance.hint': '控制三处费用显示，关掉即不再渲染对应的气泡。',
        'flag.balanceLeft.title': '左下余额',
        'flag.balanceLeft.hint': '左下角的账户余额气泡。',
        'flag.balanceStair.title': '右侧进度条气泡费用（每句几毛）',
        'flag.balanceStair.hint': '阶梯气泡上按峰谷价折算的单轮花费，单位元。',
        'flag.deleteSession.title': '右键删除会话',
        'flag.deleteSession.hint': '右键会话即可删除，只删会话不删文件；回收站入口在右上角「更多操作」里，两者同开同关。',
        'flag.pageControl.title': '页面控制',
        'flag.pageControl.hint': 'Ctrl+Tab 切到当前工作区的下一个会话，Ctrl+Shift+Tab 切回上一个；PageUp / PageDown 翻页；鼠标停在右侧阶梯上可快速定位对话；聊天框里 Alt+Enter 换行。',
        'flag.hideTopEdit.title': '隐藏顶栏编辑选项',
        'flag.hideTopEdit.hint': '歪比巴卜',
        'organize.title': '整理工作区',
        'organize.hint': '把工作区根目录里不是成品的文件收进 归档/<类别>/；目录和隐藏文件不动，结果会显示移动数量。',
        'organize.button': '整理',
        'organize.running': '整理中…',
        'organize.moved': '已整理 {n} 个文件到 归档/',
        'organize.empty': '工作区根目录没有需要整理的文件',
        'organize.failed': '整理失败',
        'organize.noSession': '当前没有打开的会话，无法确定要整理哪个工作区',
        'organize.failedCount': '失败',
        'notice.title': '用户须知',
        'notice.line1': '一粥一饭，当思来之不易；半丝半缕，恒念物力维艰。',
        'notice.line2': '每句几毛，量化简以养德；一言千金，力行工程良心。',
        'notice.ack': '我已知晓',
        'row.expand': '展开说明',
        'cost.tierPeak': '峰',
        'cost.tierOff': '谷',
        'cost.session': '本对话',
        'search.label': '查找聊天内容',
        'search.placeholder': '在当前对话中查找…',
        'search.previous': '上一个',
        'search.next': '下一个',
        'search.close': '关闭',
        'search.empty': '无匹配',
        'search.count': '{n} / {total}',
        'search.partial': '已高亮 {loaded} 处，全文共 {total} 处（滚到未加载部分会继续）',
        'search.scopeMissing': '正在加载对话…',
        'trash.title': '回收站',
        'trash.failed': '打开回收站失败',
        'trash.opened': '已打开回收站文件夹',
        'export.label': '导出对话 TXT',
        'export.saved': '已导出',
        'export.failed': '导出失败：',
        'delete.label': '删除会话…',
        'delete.confirm': '删除这个会话？',
        'delete.hint': '会话目录会移到 ~/.dsh/sessions-trash，可手动恢复；删除前会自动把对话导出为 TXT 存到工作区。',
        'delete.failed': '删除失败：',
        'delete.done': '已删除，已移到回收站',
        'delete.saved': 'TXT 已存到',
        'autostart.label': '开机启动',
        'autostart.hint': '登录 Windows 后自动打开 DeepSeek，省去每次手动点图标。',
        'autostart.on': '已开启',
        'autostart.off': '已关闭',
        'autostart.failed': '设置失败：',
        'autostart.unsupported': '仅 Windows 支持开机启动。',
      },
      en: {
        'section.title': 'OneWordGold',
        'section.intro': 'Switches apply immediately, no reload needed. Turning a parent off disables its children. Click a title to expand its note.',
        'flag.search.title': 'Find',
        'flag.search.hint': 'With the search box open: ↑ / ↓ step through hits, the mouse wheel locates between matches.',
        'flag.exportTxt.title': 'Export TXT',
        'flag.exportTxt.hint': 'Exports the current session (commands and replies, in order) to a TXT file at the workspace root.',
        'flag.fontScale.title': 'Font zoom',
        'flag.fontScale.hint': 'Ctrl+= zoom in, Ctrl+- zoom out, Ctrl+0 reset. The two options below exclude regions from zooming.',
        'flag.sidebarNoScale.title': 'Do not zoom the sidebar',
        'flag.sidebarNoScale.hint': 'Keeps the session list at its original size; only the transcript grows.',
        'flag.stairNoScale.title': 'Do not zoom the right rail',
        'flag.stairNoScale.hint': 'Keeps the turn rail and its bubble at their original size.',
        'flag.balance.title': 'Balance and cost',
        'flag.balance.hint': 'Controls the three cost readouts; turning it off stops rendering the matching bubbles.',
        'flag.balanceLeft.title': 'Balance (bottom left)',
        'flag.balanceLeft.hint': 'The account balance bubble at the bottom left.',
        'flag.balanceStair.title': 'Rail bubble cost (per reply)',
        'flag.balanceStair.hint': 'Per-turn cost on the rail bubble, priced by peak/off-peak rates, in yuan.',
        'flag.deleteSession.title': 'Delete a session from its context menu',
        'flag.deleteSession.hint': 'Right-click a session to delete it: the session only, not its files. The recycle bin lives under More actions and shares this switch.',
        'flag.pageControl.title': 'Page control',
        'flag.pageControl.hint': 'Ctrl+Tab next session, Ctrl+Shift+Tab previous; PageUp / PageDown to page; hover the right rail to jump; Alt+Enter inserts a newline in the composer.',
        'flag.hideTopEdit.title': 'Hide the top-bar edit menu',
        'flag.hideTopEdit.hint': 'Wabby Wabbo',
        'organize.title': 'Tidy workspace',
        'organize.hint': 'Moves non-deliverable files from the workspace root into 归档/<category>/; folders and dotfiles stay put. The result shows how many moved.',
        'organize.button': 'Tidy',
        'organize.running': 'Tidying…',
        'organize.moved': 'Moved {n} file(s) into 归档/',
        'organize.empty': 'Nothing to tidy at the workspace root',
        'organize.failed': 'Tidy failed',
        'organize.noSession': 'No conversation is open, so the workspace to tidy is unknown',
        'organize.failedCount': 'failed',
        'notice.title': 'Please read',
        'notice.line1': 'Every meal has its labour; every thread its cost.',
        'notice.line2': 'A few cents per reply — measure to stay frugal; a word is worth a thousand gold, so build with care.',
        'notice.ack': 'Got it',
        'row.expand': 'Show note',
        'cost.tierPeak': 'peak',
        'cost.tierOff': 'off',
        'cost.session': 'Session',
        'search.label': 'Find in conversation',
        'search.placeholder': 'Find in this conversation…',
        'search.previous': 'Previous',
        'search.next': 'Next',
        'search.close': 'Close',
        'search.empty': 'No matches',
        'search.count': '{n} / {total}',
        'search.partial': '{loaded} highlighted, {total} in the whole chat (scroll to load more)',
        'search.scopeMissing': 'Conversation is still loading…',
        'trash.title': 'Recycle bin',
        'trash.failed': 'Could not open the recycle bin',
        'trash.opened': 'Opened the recycle-bin folder',
        'export.label': 'Export conversation as TXT',
        'export.saved': 'Exported',
        'export.failed': 'Export failed: ',
        'delete.label': 'Delete session…',
        'delete.confirm': 'Delete this session?',
        'delete.hint': 'The session folder is moved to ~/.dsh/sessions-trash and can be restored by hand. A TXT copy is exported into the workspace first.',
        'delete.failed': 'Delete failed: ',
        'delete.done': 'Deleted — moved to trash',
        'delete.saved': 'TXT saved to',
        'autostart.label': 'Start with Windows',
        'autostart.hint': 'Open DeepSeek automatically after you sign in to Windows.',
        'autostart.on': 'On',
        'autostart.off': 'Off',
        'autostart.failed': 'Could not change: ',
        'autostart.unsupported': 'Starting with Windows is only available on Windows.',
      },
      ja: {
        'section.title': 'OneWordGold',
        'section.intro': 'スイッチは即時反映（再読み込み不要）。親を切ると子も無効になります。見出しを押すと説明が開きます。',
        'flag.search.title': '検索',
        'flag.search.hint': '検索ボックスを開いたら ↑↓ で移動、マウスホイールでヒット間を移動します。',
        'flag.exportTxt.title': 'TXT 書き出し',
        'flag.exportTxt.hint': '現在のセッションのコマンドと応答を時系列で TXT に書き出し、ワークスペース直下に保存します。',
        'flag.fontScale.title': '文字サイズ',
        'flag.fontScale.hint': 'Ctrl+= 拡大、Ctrl+- 縮小、Ctrl+0 リセット。下の 2 項目は拡大しない範囲を指定します。',
        'flag.sidebarNoScale.title': 'サイドバーを拡大しない',
        'flag.sidebarNoScale.hint': 'セッション一覧は元のサイズのまま、本文だけを拡大します。',
        'flag.stairNoScale.title': '右側のレールを拡大しない',
        'flag.stairNoScale.hint': '右側のターンレールと吹き出しを元のサイズに保ちます。',
        'flag.balance.title': '残高と費用',
        'flag.balance.hint': '3 か所の費用表示を制御します。オフにすると該当の吹き出しを描画しません。',
        'flag.balanceLeft.title': '残高（左下）',
        'flag.balanceLeft.hint': '左下の口座残高の吹き出し。',
        'flag.balanceStair.title': 'レール吹き出しの費用（1 応答あたり）',
        'flag.balanceStair.hint': 'レールの吹き出しに表示する 1 ターンの費用（ピーク／オフピーク料金、単位は元）。',
        'flag.deleteSession.title': '右クリックでセッション削除',
        'flag.deleteSession.hint': 'セッションを右クリックで削除します（ファイルは残ります）。ゴミ箱は「その他の操作」にあり、同じスイッチで切り替わります。',
        'flag.pageControl.title': 'ページ操作',
        'flag.pageControl.hint': 'Ctrl+Tab で次のセッション、Ctrl+Shift+Tab で前へ。PageUp / PageDown でページ送り。右側レールにカーソルを合わせるとジャンプ。入力欄では Alt+Enter で改行。',
        'flag.hideTopEdit.title': '上部バーの編集メニューを隠す',
        'flag.hideTopEdit.hint': 'ワビバボ',
        'organize.title': 'ワークスペース整理',
        'organize.hint': 'ワークスペース直下の成果物でないファイルを 归档/<分類>/ に移動します。フォルダと隠しファイルは対象外。移動件数を表示します。',
        'organize.button': '整理',
        'organize.running': '整理中…',
        'organize.moved': '{n} 件を 归档/ に移動しました',
        'organize.empty': 'ワークスペース直下に整理対象はありません',
        'organize.failed': '整理に失敗しました',
        'organize.noSession': '開いているセッションがないため、整理するワークスペースを特定できません',
        'organize.failedCount': '失敗',
        'notice.title': 'ご案内',
        'notice.line1': '一飯一粥も来歴を思うべし。',
        'notice.line2': '1 応答わずか数銭——測って倹約を養い、一言は千金、丁寧に作る。',
        'notice.ack': '了解しました',
        'row.expand': '説明を開く',
        'cost.tierPeak': 'ピーク',
        'cost.tierOff': 'オフピーク',
        'cost.session': 'この会話',
        'search.label': 'チャット内を検索',
        'search.placeholder': 'この会話内を検索…',
        'search.previous': '前へ',
        'search.next': '次へ',
        'search.close': '閉じる',
        'search.empty': '一致なし',
        'search.count': '{n} / {total}',
        'search.partial': '{loaded} 件を強調、全体で {total} 件（未読み込み部分までスクロールすると継続）',
        'search.scopeMissing': '会話を読み込み中…',
        'trash.title': 'ゴミ箱',
        'trash.failed': 'ゴミ箱を開けませんでした',
        'trash.opened': 'ゴミ箱フォルダーを開きました',
        'export.label': '会話を TXT で書き出す',
        'export.saved': '書き出しました',
        'export.failed': '書き出しに失敗：',
        'delete.label': 'セッションを削除…',
        'delete.confirm': 'このセッションを削除しますか？',
        'delete.hint': 'セッションフォルダーは ~/.dsh/sessions-trash に移動し、手動で復元できます。削除前に会話を TXT でワークスペースに書き出します。',
        'delete.failed': '削除に失敗：',
        'delete.done': '削除しました（ゴミ箱へ移動）',
        'delete.saved': 'TXT の保存先',
        'autostart.label': 'Windows 起動時に開始',
        'autostart.hint': 'Windows にサインインすると DeepSeek を自動で開きます。',
        'autostart.on': 'オン',
        'autostart.off': 'オフ',
        'autostart.failed': '設定に失敗：',
        'autostart.unsupported': '自動起動は Windows でのみ利用できます。',
      },
      es: {
        'section.title': 'OneWordGold',
        'section.intro': 'Los interruptores se aplican al instante, sin recargar. Al apagar un padre se desactivan sus hijos. Pulsa un título para ver la nota.',
        'flag.search.title': 'Buscar',
        'flag.search.hint': 'Con el cuadro abierto: ↑ / ↓ recorren los resultados, la rueda del ratón sitúa entre coincidencias.',
        'flag.exportTxt.title': 'Exportar TXT',
        'flag.exportTxt.hint': 'Exporta la sesión actual (órdenes y respuestas, en orden) a un TXT en la raíz del espacio de trabajo.',
        'flag.fontScale.title': 'Zoom de texto',
        'flag.fontScale.hint': 'Ctrl+= ampliar, Ctrl+- reducir, Ctrl+0 restablecer. Las dos opciones siguientes excluyen zonas del zoom.',
        'flag.sidebarNoScale.title': 'No ampliar la barra lateral',
        'flag.sidebarNoScale.hint': 'La lista de sesiones conserva su tamaño; solo crece el texto.',
        'flag.stairNoScale.title': 'No ampliar el carril derecho',
        'flag.stairNoScale.hint': 'El carril de turnos y su burbuja conservan su tamaño.',
        'flag.balance.title': 'Saldo y coste',
        'flag.balance.hint': 'Controla las tres lecturas de coste; al desactivarlo dejan de dibujarse las burbujas.',
        'flag.balanceLeft.title': 'Saldo (abajo a la izquierda)',
        'flag.balanceLeft.hint': 'La burbuja de saldo de la cuenta abajo a la izquierda.',
        'flag.balanceStair.title': 'Coste en la burbuja del carril (por respuesta)',
        'flag.balanceStair.hint': 'Coste por turno en la burbuja del carril, según tarifa punta/valle, en yuanes.',
        'flag.deleteSession.title': 'Borrar sesión con clic derecho',
        'flag.deleteSession.hint': 'Clic derecho en una sesión para borrarla: solo la sesión, no sus archivos. La papelera está en Más acciones y comparte interruptor.',
        'flag.pageControl.title': 'Control de página',
        'flag.pageControl.hint': 'Ctrl+Tab sesión siguiente, Ctrl+Shift+Tab anterior; PageUp / PageDown para paginar; pasa el ratón por el carril derecho para saltar; Alt+Enter inserta un salto de línea.',
        'flag.hideTopEdit.title': 'Ocultar el menú Edición de la barra superior',
        'flag.hideTopEdit.hint': 'Wabi Babo',
        'organize.title': 'Ordenar espacio de trabajo',
        'organize.hint': 'Mueve los archivos que no son entregables de la raíz a 归档/<categoría>/; las carpetas y los archivos ocultos no se tocan. Se muestra cuántos se movieron.',
        'organize.button': 'Ordenar',
        'organize.running': 'Ordenando…',
        'organize.moved': 'Se movieron {n} archivo(s) a 归档/',
        'organize.empty': 'No hay nada que ordenar en la raíz',
        'organize.failed': 'Error al ordenar',
        'organize.noSession': 'No hay ninguna conversación abierta, así que no se sabe qué espacio ordenar',
        'organize.failedCount': 'fallidos',
        'notice.title': 'Aviso',
        'notice.line1': 'Cada comida cuesta su trabajo; cada hilo, su esfuerzo.',
        'notice.line2': 'Unos céntimos por respuesta: medir para ser frugal; una palabra vale mil de oro, así que construye con cuidado.',
        'notice.ack': 'Entendido',
        'row.expand': 'Ver nota',
        'cost.tierPeak': 'punta',
        'cost.tierOff': 'valle',
        'cost.session': 'Sesión',
        'search.label': 'Buscar en la conversación',
        'search.placeholder': 'Buscar en esta conversación…',
        'search.previous': 'Anterior',
        'search.next': 'Siguiente',
        'search.close': 'Cerrar',
        'search.empty': 'Sin coincidencias',
        'search.count': '{n} / {total}',
        'search.partial': '{loaded} resaltados, {total} en toda la conversación (desplázate para cargar más)',
        'search.scopeMissing': 'La conversación aún se está cargando…',
        'trash.title': 'Papelera',
        'trash.failed': 'No se pudo abrir la papelera',
        'trash.opened': 'Se abrió la carpeta de la papelera',
        'export.label': 'Exportar conversación como TXT',
        'export.saved': 'Exportado',
        'export.failed': 'Error al exportar: ',
        'delete.label': 'Eliminar sesión…',
        'delete.confirm': '¿Eliminar esta sesión?',
        'delete.hint': 'La carpeta de la sesión se mueve a ~/.dsh/sessions-trash y puede restaurarse a mano. Antes de borrar se exporta una copia TXT al espacio de trabajo.',
        'delete.failed': 'Error al eliminar: ',
        'delete.done': 'Eliminado: movido a la papelera',
        'delete.saved': 'TXT guardado en',
        'autostart.label': 'Iniciar con Windows',
        'autostart.hint': 'Abre DeepSeek automáticamente al iniciar sesión en Windows.',
        'autostart.on': 'Activado',
        'autostart.off': 'Desactivado',
        'autostart.failed': 'No se pudo cambiar: ',
        'autostart.unsupported': 'Iniciar con Windows solo está disponible en Windows.',
      },
      fr: {
        'section.title': 'OneWordGold',
        'section.intro': 'Les interrupteurs s’appliquent immédiatement, sans rechargement. Désactiver un parent désactive ses enfants. Cliquez un titre pour voir la note.',
        'flag.search.title': 'Rechercher',
        'flag.search.hint': 'Une fois la zone ouverte : ↑ / ↓ parcourent les résultats, la molette se déplace entre les occurrences.',
        'flag.exportTxt.title': 'Exporter en TXT',
        'flag.exportTxt.hint': 'Exporte la session courante (commandes et réponses, dans l’ordre) dans un TXT à la racine de l’espace de travail.',
        'flag.fontScale.title': 'Zoom du texte',
        'flag.fontScale.hint': 'Ctrl+= agrandir, Ctrl+- réduire, Ctrl+0 réinitialiser. Les deux options suivantes excluent des zones du zoom.',
        'flag.sidebarNoScale.title': 'Ne pas zoomer la barre latérale',
        'flag.sidebarNoScale.hint': 'La liste des sessions garde sa taille ; seul le texte grandit.',
        'flag.stairNoScale.title': 'Ne pas zoomer le rail de droite',
        'flag.stairNoScale.hint': 'Le rail des tours et son infobulle gardent leur taille.',
        'flag.balance.title': 'Solde et coût',
        'flag.balance.hint': 'Contrôle les trois affichages de coût ; désactivé, les infobulles correspondantes ne sont plus dessinées.',
        'flag.balanceLeft.title': 'Solde (en bas à gauche)',
        'flag.balanceLeft.hint': 'L’infobulle du solde du compte, en bas à gauche.',
        'flag.balanceStair.title': 'Coût dans l’infobulle du rail (par réponse)',
        'flag.balanceStair.hint': 'Coût par tour affiché sur l’infobulle du rail, selon le tarif heure pleine/creuse, en yuans.',
        'flag.deleteSession.title': 'Supprimer une session (clic droit)',
        'flag.deleteSession.hint': 'Clic droit sur une session pour la supprimer : la session seule, pas ses fichiers. La corbeille est dans Plus d’actions et partage l’interrupteur.',
        'flag.pageControl.title': 'Navigation',
        'flag.pageControl.hint': 'Ctrl+Tab session suivante, Ctrl+Shift+Tab précédente ; PageUp / PageDown pour paginer ; survolez le rail de droite pour sauter ; Alt+Enter insère un saut de ligne.',
        'flag.hideTopEdit.title': 'Masquer le menu Édition de la barre supérieure',
        'flag.hideTopEdit.hint': 'Wabi Babo',
        'organize.title': 'Ranger l’espace de travail',
        'organize.hint': 'Déplace les fichiers non livrables de la racine vers 归档/<catégorie>/ ; dossiers et fichiers cachés restent en place. Le nombre déplacé est affiché.',
        'organize.button': 'Ranger',
        'organize.running': 'Rangement…',
        'organize.moved': '{n} fichier(s) déplacé(s) vers 归档/',
        'organize.empty': 'Rien à ranger à la racine',
        'organize.failed': 'Échec du rangement',
        'organize.noSession': 'Aucune conversation n’est ouverte : impossible de savoir quel espace ranger',
        'organize.failedCount': 'échecs',
        'notice.title': 'À savoir',
        'notice.line1': 'Chaque repas a son labeur ; chaque fil, son effort.',
        'notice.line2': 'Quelques centimes par réponse : mesurer pour rester sobre ; une parole vaut mille pièces d’or, alors construisons avec soin.',
        'notice.ack': 'Compris',
        'row.expand': 'Voir la note',
        'cost.tierPeak': 'pleine',
        'cost.tierOff': 'creuse',
        'cost.session': 'Session',
        'search.label': 'Rechercher dans la conversation',
        'search.placeholder': 'Rechercher dans cette conversation…',
        'search.previous': 'Précédent',
        'search.next': 'Suivant',
        'search.close': 'Fermer',
        'search.empty': 'Aucun résultat',
        'search.count': '{n} / {total}',
        'search.partial': '{loaded} surlignés, {total} dans toute la conversation (faites défiler pour charger la suite)',
        'search.scopeMissing': 'La conversation est en cours de chargement…',
        'trash.title': 'Corbeille',
        'trash.failed': 'Impossible d’ouvrir la corbeille',
        'trash.opened': 'Dossier de la corbeille ouvert',
        'export.label': 'Exporter la conversation en TXT',
        'export.saved': 'Exporté',
        'export.failed': 'Échec de l’export : ',
        'delete.label': 'Supprimer la session…',
        'delete.confirm': 'Supprimer cette session ?',
        'delete.hint': 'Le dossier de la session est déplacé vers ~/.dsh/sessions-trash et peut être restauré à la main. Une copie TXT est d’abord exportée dans l’espace de travail.',
        'delete.failed': 'Échec de la suppression : ',
        'delete.done': 'Supprimé — déplacé dans la corbeille',
        'delete.saved': 'TXT enregistré dans',
        'autostart.label': 'Lancer avec Windows',
        'autostart.hint': 'Ouvre DeepSeek automatiquement après la connexion à Windows.',
        'autostart.on': 'Activé',
        'autostart.off': 'Désactivé',
        'autostart.failed': 'Impossible de modifier : ',
        'autostart.unsupported': 'Le lancement avec Windows n’est disponible que sous Windows.',
      },
      de: {
        'section.title': 'OneWordGold',
        'section.intro': 'Schalter wirken sofort, ohne Neuladen. Ein ausgeschalteter Elternpunkt deaktiviert seine Kinder. Titel anklicken, um den Hinweis zu öffnen.',
        'flag.search.title': 'Suchen',
        'flag.search.hint': 'Im geöffneten Suchfeld: ↑ / ↓ durch Treffer, Mausrad zum Springen zwischen Treffern.',
        'flag.exportTxt.title': 'TXT exportieren',
        'flag.exportTxt.hint': 'Exportiert die aktuelle Sitzung (Befehle und Antworten, in Reihenfolge) als TXT in das Arbeitsverzeichnis.',
        'flag.fontScale.title': 'Schriftzoom',
        'flag.fontScale.hint': 'Ctrl+= vergrößern, Ctrl+- verkleinern, Ctrl+0 zurücksetzen. Die beiden Optionen darunter nehmen Bereiche vom Zoom aus.',
        'flag.sidebarNoScale.title': 'Seitenleiste nicht zoomen',
        'flag.sidebarNoScale.hint': 'Die Sitzungsliste bleibt in Originalgröße; nur der Text wächst.',
        'flag.stairNoScale.title': 'Rechte Leiste nicht zoomen',
        'flag.stairNoScale.hint': 'Die Turn-Leiste und ihre Blase behalten ihre Größe.',
        'flag.balance.title': 'Guthaben und Kosten',
        'flag.balance.hint': 'Steuert die drei Kostenanzeigen; ausgeschaltet werden die passenden Blasen nicht mehr gezeichnet.',
        'flag.balanceLeft.title': 'Guthaben (unten links)',
        'flag.balanceLeft.hint': 'Die Guthabenblase des Kontos unten links.',
        'flag.balanceStair.title': 'Kosten in der Leistenblase (pro Antwort)',
        'flag.balanceStair.hint': 'Kosten pro Turn auf der Leistenblase, nach Haupt- und Nebentarif, in Yuan.',
        'flag.deleteSession.title': 'Sitzung per Kontextmenü löschen',
        'flag.deleteSession.hint': 'Rechtsklick auf eine Sitzung löscht sie – nur die Sitzung, nicht die Dateien. Der Papierkorb liegt unter Weitere Aktionen und teilt den Schalter.',
        'flag.pageControl.title': 'Seitennavigation',
        'flag.pageControl.hint': 'Ctrl+Tab nächste Sitzung, Ctrl+Shift+Tab vorherige; PageUp / PageDown blättern; über die rechte Leiste fahren zum Springen; Alt+Enter fügt einen Zeilenumbruch ein.',
        'flag.hideTopEdit.title': 'Bearbeiten-Menü der oberen Leiste ausblenden',
        'flag.hideTopEdit.hint': 'Wabi Babo',
        'organize.title': 'Arbeitsverzeichnis aufräumen',
        'organize.hint': 'Verschiebt Dateien, die keine Ergebnisse sind, aus dem Wurzelverzeichnis nach 归档/<Kategorie>/; Ordner und versteckte Dateien bleiben. Die Anzahl wird angezeigt.',
        'organize.button': 'Aufräumen',
        'organize.running': 'Räume auf…',
        'organize.moved': '{n} Datei(en) nach 归档/ verschoben',
        'organize.empty': 'Im Wurzelverzeichnis gibt es nichts aufzuräumen',
        'organize.failed': 'Aufräumen fehlgeschlagen',
        'organize.noSession': 'Keine Unterhaltung geöffnet – das aufzuräumende Arbeitsverzeichnis ist unbekannt',
        'organize.failedCount': 'fehlgeschlagen',
        'notice.title': 'Hinweis',
        'notice.line1': 'Jede Mahlzeit hat ihre Mühe; jeder Faden seinen Aufwand.',
        'notice.line2': 'Ein paar Cent pro Antwort – messen, um sparsam zu bleiben; ein Wort ist tausend Gold wert, also baue mit Sorgfalt.',
        'notice.ack': 'Verstanden',
        'row.expand': 'Hinweis öffnen',
        'cost.tierPeak': 'Spitze',
        'cost.tierOff': 'Nebentarif',
        'cost.session': 'Sitzung',
        'search.label': 'In der Unterhaltung suchen',
        'search.placeholder': 'In dieser Unterhaltung suchen…',
        'search.previous': 'Zurück',
        'search.next': 'Weiter',
        'search.close': 'Schließen',
        'search.empty': 'Keine Treffer',
        'search.count': '{n} / {total}',
        'search.partial': '{loaded} hervorgehoben, {total} im gesamten Verlauf (scrollen, um mehr zu laden)',
        'search.scopeMissing': 'Die Unterhaltung lädt noch…',
        'trash.title': 'Papierkorb',
        'trash.failed': 'Papierkorb konnte nicht geöffnet werden',
        'trash.opened': 'Papierkorb-Ordner geöffnet',
        'export.label': 'Unterhaltung als TXT exportieren',
        'export.saved': 'Exportiert',
        'export.failed': 'Export fehlgeschlagen: ',
        'delete.label': 'Sitzung löschen…',
        'delete.confirm': 'Diese Sitzung löschen?',
        'delete.hint': 'Der Sitzungsordner wird nach ~/.dsh/sessions-trash verschoben und lässt sich von Hand wiederherstellen. Vorher wird eine TXT-Kopie in das Arbeitsverzeichnis exportiert.',
        'delete.failed': 'Löschen fehlgeschlagen: ',
        'delete.done': 'Gelöscht – in den Papierkorb verschoben',
        'delete.saved': 'TXT gespeichert unter',
        'autostart.label': 'Mit Windows starten',
        'autostart.hint': 'Öffnet DeepSeek automatisch nach der Windows-Anmeldung.',
        'autostart.on': 'An',
        'autostart.off': 'Aus',
        'autostart.failed': 'Änderung fehlgeschlagen: ',
        'autostart.unsupported': 'Autostart ist nur unter Windows verfügbar.',
      },
      ru: {
        'section.title': 'OneWordGold',
        'section.intro': 'Переключатели применяются сразу, без перезагрузки. Отключение родителя отключает дочерние. Нажмите заголовок, чтобы раскрыть пояснение.',
        'flag.search.title': 'Поиск',
        'flag.search.hint': 'Когда поле открыто: ↑ / ↓ — переход по совпадениям, колесо мыши — перемещение между ними.',
        'flag.exportTxt.title': 'Экспорт в TXT',
        'flag.exportTxt.hint': 'Сохраняет текущую сессию (команды и ответы по порядку) в TXT в корне рабочей папки.',
        'flag.fontScale.title': 'Масштаб текста',
        'flag.fontScale.hint': 'Ctrl+= увеличить, Ctrl+- уменьшить, Ctrl+0 сбросить. Два пункта ниже исключают области из масштабирования.',
        'flag.sidebarNoScale.title': 'Не масштабировать боковую панель',
        'flag.sidebarNoScale.hint': 'Список сессий остаётся исходного размера; увеличивается только текст.',
        'flag.stairNoScale.title': 'Не масштабировать правую шкалу',
        'flag.stairNoScale.hint': 'Шкала ходов и её подсказка остаются исходного размера.',
        'flag.balance.title': 'Баланс и стоимость',
        'flag.balance.hint': 'Управляет тремя показателями стоимости; при отключении соответствующие подсказки не рисуются.',
        'flag.balanceLeft.title': 'Баланс (слева внизу)',
        'flag.balanceLeft.hint': 'Подсказка с балансом счёта слева внизу.',
        'flag.balanceStair.title': 'Стоимость в подсказке шкалы (за ответ)',
        'flag.balanceStair.hint': 'Стоимость одного хода на подсказке шкалы по тарифу пик/непик, в юанях.',
        'flag.deleteSession.title': 'Удаление сессии правой кнопкой',
        'flag.deleteSession.hint': 'Правый клик по сессии удаляет её — только сессию, не файлы. Корзина находится в «Других действиях» и управляется тем же переключателем.',
        'flag.pageControl.title': 'Навигация по страницам',
        'flag.pageControl.hint': 'Ctrl+Tab — следующая сессия, Ctrl+Shift+Tab — предыдущая; PageUp / PageDown — листание; наведение на правую шкалу — переход; Alt+Enter — перенос строки.',
        'flag.hideTopEdit.title': 'Скрыть меню «Правка» в верхней панели',
        'flag.hideTopEdit.hint': 'Ваби Бабо',
        'organize.title': 'Навести порядок в рабочей папке',
        'organize.hint': 'Переносит файлы, не являющиеся результатами, из корня в 归档/<категория>/; папки и скрытые файлы не трогаются. Показывается число перенесённых.',
        'organize.button': 'Упорядочить',
        'organize.running': 'Навожу порядок…',
        'organize.moved': 'Перенесено файлов: {n} → 归档/',
        'organize.empty': 'В корне нечего упорядочивать',
        'organize.failed': 'Не удалось навести порядок',
        'organize.noSession': 'Нет открытой беседы — неизвестно, какую рабочую папку упорядочивать',
        'organize.failedCount': 'с ошибкой',
        'notice.title': 'К сведению',
        'notice.line1': 'Каждая трапеза — это чей-то труд; каждая нить — усилие.',
        'notice.line2': 'Несколько копеек за ответ — измеряй, чтобы быть бережливым; слово стоит тысячи золотых, поэтому делай с усердием.',
        'notice.ack': 'Понятно',
        'row.expand': 'Показать пояснение',
        'cost.tierPeak': 'пик',
        'cost.tierOff': 'непик',
        'cost.session': 'Беседа',
        'search.label': 'Поиск в беседе',
        'search.placeholder': 'Искать в этой беседе…',
        'search.previous': 'Назад',
        'search.next': 'Вперёд',
        'search.close': 'Закрыть',
        'search.empty': 'Нет совпадений',
        'search.count': '{n} / {total}',
        'search.partial': 'Выделено {loaded}, всего в беседе {total} (прокрутите, чтобы загрузить ещё)',
        'search.scopeMissing': 'Беседа ещё загружается…',
        'trash.title': 'Корзина',
        'trash.failed': 'Не удалось открыть корзину',
        'trash.opened': 'Папка корзины открыта',
        'export.label': 'Экспорт беседы в TXT',
        'export.saved': 'Экспортировано',
        'export.failed': 'Ошибка экспорта: ',
        'delete.label': 'Удалить беседу…',
        'delete.confirm': 'Удалить эту беседу?',
        'delete.hint': 'Папка беседы перемещается в ~/.dsh/sessions-trash, восстановить можно вручную. Перед удалением копия TXT сохраняется в рабочую папку.',
        'delete.failed': 'Ошибка удаления: ',
        'delete.done': 'Удалено — перемещено в корзину',
        'delete.saved': 'TXT сохранён в',
        'autostart.label': 'Запускать с Windows',
        'autostart.hint': 'Автоматически открывать DeepSeek после входа в Windows.',
        'autostart.on': 'Включено',
        'autostart.off': 'Отключено',
        'autostart.failed': 'Не удалось изменить: ',
        'autostart.unsupported': 'Автозапуск доступен только в Windows.',
      },
      pt: {
        'section.title': 'OneWordGold',
        'section.intro': 'Os interruptores aplicam-se de imediato, sem recarregar. Desligar um pai desativa os filhos. Clique num título para ver a nota.',
        'flag.search.title': 'Pesquisar',
        'flag.search.hint': 'Com a caixa aberta: ↑ / ↓ percorrem os resultados, a roda do rato desloca entre ocorrências.',
        'flag.exportTxt.title': 'Exportar TXT',
        'flag.exportTxt.hint': 'Exporta a sessão atual (comandos e respostas, por ordem) para um TXT na raiz da área de trabalho.',
        'flag.fontScale.title': 'Zoom do texto',
        'flag.fontScale.hint': 'Ctrl+= ampliar, Ctrl+- reduzir, Ctrl+0 restaurar. As duas opções abaixo excluem áreas do zoom.',
        'flag.sidebarNoScale.title': 'Não ampliar a barra lateral',
        'flag.sidebarNoScale.hint': 'A lista de sessões mantém o tamanho; só o texto cresce.',
        'flag.stairNoScale.title': 'Não ampliar o trilho direito',
        'flag.stairNoScale.hint': 'O trilho de turnos e a sua bolha mantêm o tamanho.',
        'flag.balance.title': 'Saldo e custo',
        'flag.balance.hint': 'Controla as três leituras de custo; desligado, as bolhas correspondentes deixam de ser desenhadas.',
        'flag.balanceLeft.title': 'Saldo (canto inferior esquerdo)',
        'flag.balanceLeft.hint': 'A bolha de saldo da conta no canto inferior esquerdo.',
        'flag.balanceStair.title': 'Custo na bolha do trilho (por resposta)',
        'flag.balanceStair.hint': 'Custo por turno na bolha do trilho, pela tarifa de pico e fora de pico, em yuan.',
        'flag.deleteSession.title': 'Eliminar sessão pelo menu de contexto',
        'flag.deleteSession.hint': 'Clique com o botão direito numa sessão para a eliminar: só a sessão, não os ficheiros. A reciclagem fica em Mais ações e partilha o interruptor.',
        'flag.pageControl.title': 'Controlo de página',
        'flag.pageControl.hint': 'Ctrl+Tab sessão seguinte, Ctrl+Shift+Tab anterior; PageUp / PageDown para paginar; passe o rato no trilho direito para saltar; Alt+Enter insere uma quebra de linha.',
        'flag.hideTopEdit.title': 'Ocultar o menu Editar da barra superior',
        'flag.hideTopEdit.hint': 'Wabi Babo',
        'organize.title': 'Organizar área de trabalho',
        'organize.hint': 'Move ficheiros que não são entregáveis da raiz para 归档/<categoria>/; pastas e ficheiros ocultos ficam como estão. O resultado mostra quantos foram movidos.',
        'organize.button': 'Organizar',
        'organize.running': 'A organizar…',
        'organize.moved': '{n} ficheiro(s) movido(s) para 归档/',
        'organize.empty': 'Nada para organizar na raiz',
        'organize.failed': 'Falha ao organizar',
        'organize.noSession': 'Não há conversa aberta, por isso não se sabe que área organizar',
        'organize.failedCount': 'falhados',
        'notice.title': 'Aviso',
        'notice.line1': 'Cada refeição tem o seu trabalho; cada fio, o seu esforço.',
        'notice.line2': 'Alguns cêntimos por resposta — medir para poupar; uma palavra vale mil de ouro, por isso constrói com cuidado.',
        'notice.ack': 'Entendido',
        'row.expand': 'Ver nota',
        'cost.tierPeak': 'pico',
        'cost.tierOff': 'fora de pico',
        'cost.session': 'Sessão',
        'search.label': 'Pesquisar na conversa',
        'search.placeholder': 'Pesquisar nesta conversa…',
        'search.previous': 'Anterior',
        'search.next': 'Seguinte',
        'search.close': 'Fechar',
        'search.empty': 'Sem resultados',
        'search.count': '{n} / {total}',
        'search.partial': '{loaded} realçados, {total} em toda a conversa (deslize para carregar mais)',
        'search.scopeMissing': 'A conversa ainda está a carregar…',
        'trash.title': 'Reciclagem',
        'trash.failed': 'Não foi possível abrir a reciclagem',
        'trash.opened': 'Pasta da reciclagem aberta',
        'export.label': 'Exportar conversa como TXT',
        'export.saved': 'Exportado',
        'export.failed': 'Falha ao exportar: ',
        'delete.label': 'Eliminar sessão…',
        'delete.confirm': 'Eliminar esta sessão?',
        'delete.hint': 'A pasta da sessão é movida para ~/.dsh/sessions-trash e pode ser restaurada à mão. Antes de eliminar, é exportada uma cópia TXT para a área de trabalho.',
        'delete.failed': 'Falha ao eliminar: ',
        'delete.done': 'Eliminado — movido para a reciclagem',
        'delete.saved': 'TXT guardado em',
        'autostart.label': 'Iniciar com o Windows',
        'autostart.hint': 'Abre o DeepSeek automaticamente após iniciar sessão no Windows.',
        'autostart.on': 'Ativado',
        'autostart.off': 'Desativado',
        'autostart.failed': 'Não foi possível alterar: ',
        'autostart.unsupported': 'Iniciar com o Windows só está disponível no Windows.',
      },
    };

    const TEXT_FALLBACK = ['en', 'zh'];

    // 语言码归一：zh-CN / zh-TW → zh，pt-BR → pt，其余取前两位。
    function currentLang() {
      const raw = String(
        (document.documentElement && document.documentElement.lang)
        || (typeof navigator !== 'undefined' && navigator.language)
        || 'zh',
      ).toLowerCase();
      const short = raw.slice(0, 2);
      if (Object.prototype.hasOwnProperty.call(TEXT, short)) return short;
      if (short === 'zh') return 'zh';
      return 'en';
    }

    let cachedLang = null;
    let cachedTable = null;
    function table() {
      const lang = currentLang();
      if (lang !== cachedLang) {
        cachedLang = lang;
        cachedTable = TEXT[lang] || TEXT.zh;
      }
      return cachedTable;
    }

    // t('key', { n: 3 }) → 取当前语言文案，占位符 {n} 用第二个参数替换。
    function t(key, values) {
      const dict = table();
      let text = dict[key];
      if (text === undefined) {
        for (const fallback of TEXT_FALLBACK) {
          const other = TEXT[fallback];
          if (other && other[key] !== undefined) { text = other[key]; break; }
        }
      }
      if (text === undefined) return key;
      if (values && typeof values === 'object') {
        for (const name of Object.keys(values)) {
          text = text.split(`{${name}}`).join(String(values[name]));
        }
      }
      return text;
    }

    // 每个开关只存 key；显示文字在下面的 TEXT 里按语言取，见 t()。
    const FLAG_TREE = [
      {
        key: 'search',
        titleKey: 'flag.search.title',
        hintKey: 'flag.search.hint',
      },
      {
        key: 'exportTxt',
        titleKey: 'flag.exportTxt.title',
        hintKey: 'flag.exportTxt.hint',
      },
      {
        key: 'fontScale',
        titleKey: 'flag.fontScale.title',
        hintKey: 'flag.fontScale.hint',
        children: [
          { key: 'sidebarNoScale', titleKey: 'flag.sidebarNoScale.title', hintKey: 'flag.sidebarNoScale.hint' },
          { key: 'stairNoScale', titleKey: 'flag.stairNoScale.title', hintKey: 'flag.stairNoScale.hint' },
        ],
      },
      {
        key: 'balance',
        titleKey: 'flag.balance.title',
        hintKey: 'flag.balance.hint',
        children: [
          { key: 'balanceLeft', titleKey: 'flag.balanceLeft.title', hintKey: 'flag.balanceLeft.hint' },
          { key: 'balanceStair', titleKey: 'flag.balanceStair.title', hintKey: 'flag.balanceStair.hint' },
        ],
      },
      {
        key: 'deleteSession',
        titleKey: 'flag.deleteSession.title',
        hintKey: 'flag.deleteSession.hint',
      },
      {
        key: 'pageControl',
        titleKey: 'flag.pageControl.title',
        hintKey: 'flag.pageControl.hint',
      },
      {
        key: 'hideTopEdit',
        titleKey: 'flag.hideTopEdit.title',
        hintKey: 'flag.hideTopEdit.hint',
      },
    ];

    function loadFlags() {
      const next = { ...FLAG_DEFAULTS };
      try {
        const raw = JSON.parse(localStorage.getItem(FLAGS_KEY) || '{}');
        if (raw && typeof raw === 'object') {
          for (const key of Object.keys(FLAG_DEFAULTS)) {
            if (typeof raw[key] === 'boolean') next[key] = raw[key];
          }
        }
      } catch { /* ignore */ }
      return next;
    }

    let flags = loadFlags();
    const flagListeners = new Set();

    function onFlags(listener) {
      flagListeners.add(listener);
      return () => { flagListeners.delete(listener); };
    }

    function emitFlags() {
      for (const listener of [...flagListeners]) {
        try { listener(flags); } catch (error) { console.warn('[one-word-gold] flag listener failed', error); }
      }
    }

    function setFlag(key, value) {
      if (!(key in flags) || flags[key] === value) return;
      flags = { ...flags, [key]: value };
      try { localStorage.setItem(FLAGS_KEY, JSON.stringify(flags)); } catch { /* ignore */ }
      emitFlags();
    }

    function parentOfFlag(key) {
      for (const node of FLAG_TREE) {
        if (node.children && node.children.some((child) => child.key === key)) return node.key;
      }
      return null;
    }

    // 父开关关闭 => 子开关视为关闭；未登记的键默认开启（不影响既有行为）。
    function flagOn(key) {
      if (!(key in flags)) return true;
      if (!flags[key]) return false;
      const parent = parentOfFlag(key);
      return parent === null ? true : flagOn(parent);
    }

    // part(key, module)：登记一个可被开关挂载/卸载的功能模块。
    function part(key, module) {
      module.key = key;
      parts.push(module);
      return module;
    }

    // 设置面板没有独立的启动按钮：入口藏在左下角的账号菜单里（账号菜单 → 设置），
    // 侧边栏的 [data-slot="sidebar.settings"] 里放的是账号头像按钮，不是设置按钮。
    // 所以任何「打开设置」的入口都走这条路径：先点账号菜单，再点「设置」菜单项。
    const SETTINGS_ITEM_LABEL = /^(设置|設定|Settings|Einstellungen|Paramètres|Configuración|Configurações|Настройки)/i;
    function settingsDialogOpen() {
      return document.querySelector(DOM.settingsDialog) !== null;
    }
    function settingsLauncher() {
      return document.querySelector('[data-slot="settings.launcher"] button[aria-haspopup="menu"]')
        || document.querySelector('[data-slot="sidebar.settings"] button')
        || document.querySelector('[data-slot="settings.launcher"] [role="button"]');
    }
    function settingsMenuItem() {
      const items = document.querySelectorAll('[role="menuitem"]');
      for (const el of items) {
        const label = String(el.textContent || '').trim();
        if (SETTINGS_ITEM_LABEL.test(label)) return el;
      }
      return null;
    }
    function openSettingsPanel() {
      if (settingsDialogOpen()) return true;
      const button = settingsLauncher();
      if (!button) return false;
      const alreadyOpenItem = settingsMenuItem();
      if (alreadyOpenItem) {
        alreadyOpenItem.click();
        return true;
      }
      button.click();
      let tries = 0;
      const tick = () => {
        if (settingsDialogOpen()) return;
        const item = settingsMenuItem();
        if (item) {
          item.click();
          return;
        }
        tries += 1;
        if (tries > 25) return;
        window.setTimeout(tick, 40);
      };
      window.setTimeout(tick, 40);
      return true;
    }

    // ===== search =====
    // ── 会话滚动容器：全插件唯一的查找逻辑 ─────────────────────────────────
    // 优先用 [data-conversation-scroll]；结构变动时退回「从消息节点向上找
    // overflow-y: auto/scroll 的祖先」。这套判断以前在四个地方各写一遍，条件
    // 还不一致（有的要求可滚动、有的不要求），改一处很容易漏掉另外三处。
    function transcriptScroller(options) {
      const settings = options || {};
      const explicit = document.querySelector(DOM.scroller);
      if (explicit) {
        if (settings.scrollable === false) return explicit;
        if (explicit.scrollHeight > explicit.clientHeight + 4) return explicit;
      }
      const anchor = document.querySelector('[data-message-id], [data-turn-id]');
      let node = anchor;
      while (node && node !== document.body) {
        const style = window.getComputedStyle(node);
        const overflow = style.overflowY;
        if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 8) return node;
        node = node.parentElement;
      }
      // 会话很短、压根不需要滚动时，[data-conversation-scroll] 仍然是正确的作用域。
      return explicit || null;
    }

    const scroller = () => transcriptScroller();

    // ── 观察根：别一上来就盯 document.body ─────────────────────────────────
    // 会话内容容器在会话切换时是复用的（只换 data-conversation-session 属性），
    // 所以拿它当观察根既稳定又比 body 小得多；流式输出时回调不会被侧栏、设置
    // 面板之类的无关改动唤醒。
    function transcriptHost() {
      return document.querySelector(DOM.conversation)
        || document.querySelector(DOM.scroller)
        || document.body;
    }

    // 侧边栏容器：页面上带 data-slot="sidebar"，拿不到就退回 body（只在极早期
    // 出现，那时观察 body 也不会漏事件）。
    function sidebarHost() {
      return document.querySelector('[data-slot="sidebar"]') || document.body;
    }

    // 把观察器挂到 transcriptHost() 上；挂载时容器还没渲染就退回 body，
    // 并在每次回调里重新比对一次，容器出现后自动改挂过去。
    function observeTranscript(observer, options) {
      let target = null;
      const attach = () => {
        const next = transcriptHost();
        if (next === target) return;
        target = next;
        observer.disconnect();
        observer.observe(next, options);
      };
      attach();
      return attach;
    }

    // ── DOM 契约 ─────────────────────────────────────────────────────────
    // DSH 的 CSS Module 类名带构建哈希（如 wnFoaW_sessionRow），升级后可能变。
    // 全插件只用这一份选择器表：改这里一处就够，同时启动时自检一次，不匹配会
    // 写进 client-error.log，而不是让功能静默失效。
    const DOM = {
      scroller: '[data-conversation-scroll]',
      conversation: '[data-conversation-content]',
      chatTurn: '[data-chat-turn]',
      sessionRow: '[class*="_sessionRow"]',
      projectRow: '[class*="_projectRow"]',
      meta: '[class*="_meta"]',
      time: '[class*="_time"]',
      sidebar: '[data-slot="sidebar"]',
      settingsDialog: '[data-shortcut-modal="settings"]',
    };

    // 启动自检：把每个契约选择器的命中数报一次。数量为 0 不一定是坏了（比如
    // 还没有会话时就没有 sessionRow），所以只在有缺失时记一条，附带全部计数，
    // 便于区分「当前没有数据」和「DSH 改了类名」。
    function checkDomContract() {
      const counts = {};
      let missing = 0;
      for (const name of Object.keys(DOM)) {
        let count = 0;
        try { count = document.querySelectorAll(DOM[name]).length; } catch { count = -1; }
        counts[name] = count;
        if (count === 0) missing += 1;
      }
      if (missing > 0) {
        try {
          const message = JSON.stringify({ counts, lang: document.documentElement.lang || '' });
          fetch('/one-word-gold/client-error?where=dom-contract&message=' + encodeURIComponent(message)).catch(() => {});
        } catch { /* diagnostics must never throw */ }
      }
      return counts;
    }

    part('search', (() => {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
    const {
      Button, Tooltip,
      IconSearchOutlineRegular, IconChevronUpOutlineRegular, IconChevronDownOutlineRegular, IconCloseOutlineRegular,
    } = primitives;

    const h = React.createElement;
    const { useSyncExternalStore } = React;

    const NS = 'conversationSearch';
    const ALL_HIGHLIGHT = 'dsh-conv-search-all';
    const CUR_HIGHLIGHT = 'dsh-conv-search-current';
    const MAX_MATCHES = 500;
    const STYLE_ID = 'dsh-conv-search-style';

    // ── shared state ────────────────────────────────────────────────────────
    const state = {
      open: false,
      sessionId: undefined,
      anchor: null,
      query: '',
      index: 0,
      count: 0,
      serverTotal: 0,
      truncated: false,
      scopeMissing: false,
      matches: [],
    };
    const listeners = new Set();
    const emit = () => { for (const listener of listeners) { try { listener(); } catch { /* ignore */ } } };
    const subscribe = (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
    // useSyncExternalStore compares snapshots with Object.is: returning the mutable
    // state object would look unchanged and React would skip every re-render, so each
    // update publishes a fresh copy.
    let current = { ...state };
    const snapshot = () => current;
    const update = (patch) => {
      Object.assign(state, patch);
      current = { ...state };
      emit();
    };

    // ── transcript index (cached per scroller, invalidated on mutation) ─────
    let cacheRoot = null;
    let cacheTurns = [];
    let cacheDirty = true;
    const markDirty = () => { cacheDirty = true; };

    function turnsOf(root) {
      if (root === cacheRoot && !cacheDirty) return cacheTurns;
      const turns = [];
      const rows = root.querySelectorAll('[data-chat-turn]');
      const list = rows.length > 0 ? Array.from(rows) : [root];
      const visible = (element) => {
        // Fast path: a text node in normal flow has an offset parent. Only
        // elements without one (display:none, position:fixed, or <body>) need
        // the more expensive rect lookup. This keeps the per-node cost near
        // zero on large transcripts, which is what let typing feel laggy.
        if (element.offsetParent !== null) return true;
        try { return element.getClientRects().length > 0; } catch { return true; }
      };
      for (const row of list) {
        const segs = [];
        let text = '';
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT, null);
        let node;
        while ((node = walker.nextNode()) !== null) {
          const parent = node.parentElement;
          if (!parent) continue;
          const tag = parent.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') continue;
          const value = node.nodeValue;
          if (!value || value.trim() === '') continue;
          // Collapsed tool output and clipped blocks keep their text in the DOM
          // but paint nothing: counting them made the hit counter disagree with
          // the visible highlights.
          if (!visible(parent)) continue;
          segs.push({ node, start: text.length, end: text.length + value.length });
          text += value;
        }
        if (text.trim() !== '') turns.push({ el: row, text, segs });
      }
      cacheRoot = root;
      cacheTurns = turns;
      cacheDirty = false;
      return turns;
    }

    function rangesFor(turn, start, end) {
      const ranges = [];
      for (const seg of turn.segs) {
        const from = Math.max(start, seg.start);
        const to = Math.min(end, seg.end);
        if (from >= to) continue;
        const range = document.createRange();
        range.setStart(seg.node, from - seg.start);
        range.setEnd(seg.node, to - seg.start);
        try { if (range.getClientRects().length === 0) continue; } catch { /* keep */ }
        ranges.push(range);
      }
      return ranges;
    }

    function supportsHighlight() {
      return typeof Highlight !== 'undefined' && typeof CSS !== 'undefined' && CSS.highlights !== undefined;
    }

    function clearHighlights() {
      if (!supportsHighlight()) return;
      CSS.highlights.delete(ALL_HIGHLIGHT);
      CSS.highlights.delete(CUR_HIGHLIGHT);
    }

    function paint(matches, active) {
      if (!supportsHighlight()) return;
      const all = [];
      for (const match of matches) for (const range of match.ranges) all.push(range);
      const current = matches[active] ? matches[active].ranges : [];
      CSS.highlights.set(ALL_HIGHLIGHT, new Highlight(...all));
      CSS.highlights.set(CUR_HIGHLIGHT, new Highlight(...current));
    }

    function computeMatches(query) {
      const root = scroller();
      if (!root) return { matches: [], truncated: false, scopeMissing: true };
      const needle = query.trim().toLowerCase();
      if (needle === '') return { matches: [], truncated: false, scopeMissing: false };
      const matches = [];
      let truncated = false;
      for (const turn of turnsOf(root)) {
        const haystack = turn.text.toLowerCase();
        let from = 0;
        let at;
        while ((at = haystack.indexOf(needle, from)) !== -1) {
          const ranges = rangesFor(turn, at, at + needle.length);
          if (ranges.length > 0) matches.push({ ranges, el: turn.el });
          from = at + needle.length;
          if (matches.length >= MAX_MATCHES) { truncated = true; break; }
        }
        if (truncated) break;
      }
      return { matches, truncated, scopeMissing: false };
    }

    function reveal(match) {
      if (!match || !match.el) return;
      const reduced = typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try { match.el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
      catch { try { match.el.scrollIntoView(); } catch { /* ignore */ } }
    }

    function runSearch(query, keepIndex, shouldReveal = true) {
      const result = computeMatches(query);
      const index = keepIndex && state.index < result.matches.length ? state.index : 0;
      update({ ...result, count: result.matches.length, index });
      paint(result.matches, index);
      if (shouldReveal) reveal(result.matches[index]);
    }

    let searchTimer = 0;
    function scheduleSearch(query) {
      // Update the controlled input immediately (cheap) so no keystroke is
      // ever replayed or lost; the expensive DOM scan is deferred. Running the
      // full scan in the same tick blocked the main thread long enough that a
      // fast typist's next character landed on a stale value and was eaten.
      update({ query });
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => { searchTimer = 0; runSearch(query, false, false); }, 60);
      fetchServerTotal(query);
    }

    let totalTimer = 0;
    let totalGeneration = 0;
    function fetchServerTotal(query) {
      const needle = query.trim();
      if (needle === '') {
        update({ serverTotal: 0 });
        return;
      }
      const sessionId = state.sessionId;
      if (!sessionId) return;
      const generation = ++totalGeneration;
      if (totalTimer) clearTimeout(totalTimer);
      totalTimer = window.setTimeout(() => {
        totalTimer = 0;
        fetch(`/one-word-gold/search?session=${encodeURIComponent(sessionId)}&q=${encodeURIComponent(needle)}`, { cache: 'no-store' })
          .then((response) => (response.ok ? response.json() : null))
          .then((data) => {
            if (data && data.ok && generation === totalGeneration) update({ serverTotal: data.total || 0 });
          })
          .catch(() => { /* server count is a hint, not a gate */ });
      }, 140);
    }

    function openSearch(sessionId, rect) {
      update({
        open: true, sessionId, query: '', index: 0, count: 0, serverTotal: 0, matches: [], truncated: false, scopeMissing: false,
        anchor: rect
          ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
          : state.anchor,
      });
      clearHighlights();
      window.setTimeout(() => {
        const input = document.querySelector('[data-conv-search-input]');
        if (input) { input.focus(); input.select?.(); }
      }, 0);
    }

    function closeSearch() {
      if (searchTimer) { clearTimeout(searchTimer); searchTimer = 0; }
      if (totalTimer) { clearTimeout(totalTimer); totalTimer = 0; }
      clearHighlights();
      update({ open: false, query: '', count: 0, serverTotal: 0, matches: [], index: 0, truncated: false, scopeMissing: false });
    }

    function step(delta) {
      if (state.count === 0) return;
      jumpHalfPage(delta);
    }

    // Both the wheel and the arrow buttons move the view by half a page, then
    // land on the first hit at or past that point. Picking the next hit in
    // document order made neighbouring hits look like a no-op; picking by
    // position matches what "jump half a page" should mean.
    function jumpHalfPage(direction) {
      const sc = scroller();
      if (!sc || state.count === 0) return;
      const half = Math.max(160, Math.round(sc.clientHeight * 0.5));
      const targetTop = sc.scrollTop + direction * half;
      const positions = state.matches.map((match) => {
        const range = match.ranges[0];
        if (!range) return Number.POSITIVE_INFINITY;
        const rect = range.getBoundingClientRect();
        return rect.top + sc.scrollTop;
      });
      let picked = -1;
      if (direction > 0) {
        for (let i = 0; i < positions.length; i += 1) {
          if (positions[i] >= targetTop) { picked = i; break; }
        }
        if (picked === -1) picked = positions.length - 1;
      } else {
        for (let i = positions.length - 1; i >= 0; i -= 1) {
          if (positions[i] <= targetTop) { picked = i; break; }
        }
        if (picked === -1) picked = 0;
      }
      const y = positions[picked];
      const top = Number.isFinite(y)
        ? Math.max(0, y - Math.round(sc.clientHeight * (direction > 0 ? 0.3 : 0.6)))
        : targetTop;
      sc.scrollTo({ top, behavior: 'smooth' });
      update({ index: picked });
      paint(state.matches, picked);
    }

    // ── components ──────────────────────────────────────────────────────────
    // The finder is built into the header row: the field opens immediately to
    // the left of its icon, inside the same utility cluster, so it never floats
    // over the transcript and never needs anchor geometry.
    function SearchButton(props) {
      const current = useSyncExternalStore(subscribe, snapshot, snapshot);
      const label = t('search.label');
      return h(React.Fragment, null,
        current.open ? h(SearchField, {}) : null,
        h(Tooltip, { label, side: 'bottom', align: 'end', portal: true },
          h(Button, {
            size: 'sm',
            icon: h(IconSearchOutlineRegular, { size: 15 }),
            'aria-label': label,
            'aria-haspopup': 'dialog',
            'aria-expanded': current.open ? 'true' : 'false',
            'data-conv-search-button': '',
            style: { color: 'var(--dsw-alias-label-secondary)', width: 28, padding: 0, flex: 'none' },
            onPointerDown: (event) => { event.stopPropagation(); },
            onClick: (event) => {
              event.stopPropagation();
              if (state.open) closeSearch();
              else openSearch(props.sessionId, null);
            },
          })));
    }

    function IconButton({ label, icon, onClick, disabled }) {
      return h('button', {
        type: 'button',
        'aria-label': label,
        title: label,
        disabled,
        className: 'dsh-conv-search-icon',
        onMouseDown: (event) => { event.preventDefault(); },
        onClick,
      }, icon);
    }

    // Inline field: no portal, no fixed positioning. It shares the header row
    // with the icon, so opening it pushes the row instead of covering the chat.
    function SearchField() {
      const current = useSyncExternalStore(subscribe, snapshot, snapshot);
      const inputRef = React.useRef(null);

      React.useEffect(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, []);

      const total = current.serverTotal > 0 ? current.serverTotal : current.count;
      const status = current.count > 0
        ? t('search.count', { n: current.index + 1, total })
        : (current.scopeMissing ? t('search.scopeMissing') : (current.query.trim() ? t('search.empty') : ''));
      const partial = current.serverTotal > 0 && current.serverTotal > current.count
        ? t('search.partial', { loaded: current.count, total: current.serverTotal })
        : null;

      return h('div', {
        className: 'dsh-conv-search-inline',
        role: 'search',
        'aria-label': t('search.label'),
        'data-conv-search-panel': '',
        title: partial || undefined,
        onPointerDown: (event) => { event.stopPropagation(); },
      },
      h(IconSearchOutlineRegular, { size: 14, className: 'dsh-conv-search-glyph' }),
      h('input', {
        ref: inputRef,
        type: 'text',
        className: 'dsh-conv-search-input',
        'data-conv-search-input': '',
        placeholder: t('search.placeholder'),
        value: current.query,
        spellCheck: false,
        autoComplete: 'off',
        'aria-label': t('search.placeholder'),
        onInput: (event) => scheduleSearch(event.currentTarget.value),
        onKeyDown: (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            step(event.shiftKey ? -1 : 1);
          } else if (event.key === 'Escape') {
            event.preventDefault();
            closeSearch();
          }
        },
      }),
      h('span', { className: 'dsh-conv-search-status', 'aria-live': 'polite' }, status),
      h(IconButton, { label: t('search.previous'), icon: h(IconChevronUpOutlineRegular, { size: 14 }), disabled: current.count === 0, onClick: () => step(-1) }),
      h(IconButton, { label: t('search.next'), icon: h(IconChevronDownOutlineRegular, { size: 14 }), disabled: current.count === 0, onClick: () => step(1) }),
      h(IconButton, { label: t('search.close'), icon: h(IconCloseOutlineRegular, { size: 14 }), onClick: closeSearch }),
      current.truncated ? h('span', { className: 'dsh-conv-search-hint' }, '…') : null);
    }

    // ── plugin ─────────────────────────────────────────────────────────────
    function apply(ctx) {
      // Panel styles: own <style>, removed with the plugin.
      ctx.effect(() => {
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = [
          '::highlight(' + ALL_HIGHLIGHT + '){background-color:rgba(255,196,0,.35);}',
          '::highlight(' + CUR_HIGHLIGHT + '){background-color:rgba(255,150,0,.65);color:inherit;}',
          '.dsh-conv-search-inline{display:flex;align-items:center;gap:4px;align-self:center;height:28px;max-width:340px;padding:0 4px 0 8px;margin-right:2px;border-radius:8px;box-sizing:border-box;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));color:var(--dsw-alias-label-primary,#e8e8e8);font-size:12px;}',
          '.dsh-conv-search-inline:focus-within{border-color:var(--dsw-alias-border-l1,rgba(255,255,255,.24));}',
          '.dsh-conv-search-row{display:flex;align-items:center;gap:6px;}',
          '.dsh-conv-search-glyph{flex:none;color:var(--dsw-alias-label-tertiary,#9aa0a6);}',
          '.dsh-conv-search-input{flex:1;min-width:0;width:130px;padding:2px 4px;border:none;outline:none;background:transparent;color:inherit;font:inherit;}',
          '.dsh-conv-search-input::placeholder{color:var(--dsw-alias-label-tertiary,#9aa0a6);}',
          '.dsh-conv-search-status{flex:none;min-width:44px;text-align:right;color:var(--dsw-alias-label-secondary,#b6b6b6);font-variant-numeric:tabular-nums;font-size:12px;}',
          '.dsh-conv-search-icon{flex:none;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary,#b6b6b6);cursor:pointer;}',
          '.dsh-conv-search-icon:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.18));color:var(--dsw-alias-label-primary,#e8e8e8);}',
          '.dsh-conv-search-icon:disabled{opacity:.4;cursor:default;background:transparent;}',
          '.dsh-conv-search-hint{flex:none;color:var(--dsw-alias-label-tertiary,#9aa0a6);font-size:12px;padding:0 2px;}',
        ].join('\n');
        document.head.appendChild(style);
        return () => { style.remove(); clearHighlights(); };
      }, 'conversation-search: styles');

      // Header entry: last utility, so it renders immediately left of "more actions".
      // The panel travels with this component through a portal, so no second slot.
      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'conversation-search',
        order: 100,
        locale: NS,
      }, SearchButton));

      ctx.effect(() => {
        const onKeyDown = (event) => {
          // While the finder is open, PageUp/PageDown page the transcript even
          // though the caret sits in the search field.
          if (state.open && (event.key === 'PageDown' || event.key === 'PageUp') && !event.altKey && !event.ctrlKey && !event.metaKey) {
            const sc = scroller();
            if (sc) {
              event.preventDefault();
              event.stopPropagation();
              sc.scrollBy({
                top: (event.key === 'PageDown' ? 1 : -1) * Math.round(sc.clientHeight * 0.85),
                behavior: 'smooth',
              });
              return;
            }
          }
          if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
          if (event.key !== 'f' && event.key !== 'F') return;
          if (!scroller()) return;
          event.preventDefault();
          if (state.open) {
            const input = document.querySelector('[data-conv-search-input]');
            if (input) { input.focus(); input.select?.(); }
            return;
          }
          const button = document.querySelector('[data-conv-search-button]');
          openSearch(state.sessionId, button ? button.getBoundingClientRect() : null);
        };
        // Mouse wheel steps through hits while the panel is open, so the page
        // itself does not scroll underneath the reader.
        let wheelAt = 0;
        const onWheel = (event) => {
          if (!state.open || state.count === 0) return;
          // Leave Ctrl/⌘ + wheel to the zoom part.
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          if (Math.abs(event.deltaY) < 4) return;
          const target = event.target;
          if (target instanceof Element && target.closest('[data-conv-search-panel]')) return;
          const sc = scroller();
          if (!sc) return;
          event.preventDefault();
          const now = Date.now();
          if (now - wheelAt < 120) return;
          wheelAt = now;
          // One notch moves half a page, so hits that sit close together still
          // produce a visible jump instead of a few pixels.
          jumpHalfPage(event.deltaY > 0 ? 1 : -1);
        };
        const onPointerDown = (event) => {
          if (!state.open) return;
          // Once the query has characters, clicking elsewhere must not dismiss
          // the panel; only the close button, Escape or Ctrl+F do that.
          if (state.query.trim() !== '') return;
          const target = event.target;
          if (!(target instanceof Element)) return;
          if (target.closest('[data-conv-search-panel]') || target.closest('[data-conv-search-button]')) return;
          closeSearch();
        };
        let observerTimer = 0;
        let reattach = () => {};
        const onMutations = (mutations) => {
          // 容器可能刚被换掉，先确保观察器挂在当前的会话内容容器上。
          reattach();
          // Typing in the search panel and its own re-renders also land here
          // (the panel is a portal on <body>): ignore them, or every keystroke
          // would invalidate the transcript index and re-scan the whole list.
          const relevant = mutations.some((mutation) => {
            const target = mutation.target;
            return target instanceof Element && target.closest('[data-conv-search-panel]') === null;
          });
          if (!relevant) return;
          if (observerTimer) return;
          observerTimer = window.setTimeout(() => {
            observerTimer = 0;
            markDirty();
            if (state.open && state.query.trim() !== '') runSearch(state.query, true, false);
          }, 180);
        };
        const observer = typeof MutationObserver === 'function'
          ? new MutationObserver(onMutations)
          : null;

        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('wheel', onWheel, { passive: false, capture: true });
        document.addEventListener('pointerdown', onPointerDown, true);
        // 只盯会话内容，不盯整棵 body。
        if (observer) reattach = observeTranscript(observer, { childList: true, subtree: true, characterData: true });

        // A virtualized transcript re-creates text nodes while scrolling, so
        // ranges painted earlier die with them. Repaint after the scroll rests.
        let scrollTimer = 0;
        const onScroll = () => {
          if (!state.open || state.query.trim() === '') return;
          if (scrollTimer) return;
          scrollTimer = window.setTimeout(() => {
            scrollTimer = 0;
            runSearch(state.query, true, false);
          }, 180);
        };
        window.addEventListener('scroll', onScroll, { capture: true, passive: true });

        return () => {
          window.removeEventListener('keydown', onKeyDown, true);
          window.removeEventListener('wheel', onWheel, { capture: true });
          window.removeEventListener('scroll', onScroll, { capture: true });
          document.removeEventListener('pointerdown', onPointerDown, true);
          if (observer) observer.disconnect();
          if (observerTimer) clearTimeout(observerTimer);
          if (scrollTimer) clearTimeout(scrollTimer);
          if (searchTimer) clearTimeout(searchTimer);
          clearHighlights();
        };
      }, 'conversation-search: listeners');
    }
      return { apply };
    })());

    // ===== recycle bin =====
    part('deleteSession', (() => {
      const React = require('react');
      const h = React.createElement;
      // A trash can: lid, body and two ribs, matching the settings glyph weight.
      function TrashIcon() {
        return h('svg', {
          width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.3,
          strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        },
          h('path', { d: 'M2.5 4.5h11' }),
          h('path', { d: 'M6 4.5V3.2h4v1.3' }),
          h('path', { d: 'M3.6 4.5l.7 8.3h7.4l.7-8.3' }),
          h('path', { d: 'M6.4 7v3.4M9.6 7v3.4' }));
      }

      function apply(ctx) {
        // The bin now lives in the Session header's "more actions" menu: one
        // trash-can entry that opens the folder holding the deleted sessions.
        // The footer button is gone so the action has a single home.
        try {
          ctx.slots.inject('contextMenu.icon', function* () {
            yield ctx.slots.register({ name: 'contextMenu.icon', key: 'one-word-gold.trash' }, TrashIcon);
          });
        } catch (error) {
          console.warn('[one-word-gold] trash icon slot failed', error && error.message);
        }
        ctx.inject(['contextMenus'], (scope) => {
          scope.effect(() => scope.contextMenus.register({
            id: 'one-word-gold.trash',
            // ui-conversation augments ContextMenuTargetMap with `sessionHeader`
            // for the header's More button, and that menu is deliberately kept
            // apart from the row/title `session` menu, so this is the target the
            // trash entry belongs to.
            target: 'sessionHeader',
            order: 100,
            resolve: () => [{
              separatorBefore: true,
              id: 'trash',
              label: t('trash.title'),
              icon: { key: 'one-word-gold.trash' },
              run: async () => {
                const say = (text, success) => {
                  try {
                    if (typeof scope.contextMenus.notify === 'function') { scope.contextMenus.notify(text, success); return; }
                  } catch { /* fall through */ }
                  console.log('[one-word-gold]', text);
                };
                try {
                  const response = await fetch('/one-word-gold/trash-open', { method: 'POST' });
                  const body = await response.json().catch(() => ({}));
                  if (!response.ok || !body.ok) throw new Error(body.error || String(response.status));
                  say(t('trash.opened'), true);
                } catch (error) {
                  const reason = error && error.message ? error.message : String(error);
                  say(`${t('trash.failed')}${reason}`, false);
                }
              },
            }],
          }), 'one-word-gold: trash menu');
        });
      }
      return { apply };
    })());

    // ===== zoom =====
    parts.push((() => {
      const SIDEBAR_ATTR = 'data-owg-zoom-sidebar';
      const STYLE_ID = 'dsh-one-word-gold-sidebar-zoom';
      const CHAT_STYLE_ID = 'dsh-one-word-gold-chat-zoom';
      const TOAST_ATTR = 'data-dsh-zoom-toast';
      const ZOOM_KEY = 'one-word-gold:zoom';
      const LEGACY_KEY = 'one-word-gold:chat-font';
      const TOAST_MS = 1600;
      const BASE_PX = 14;
      // At 100% the transcript keeps DSH's own font size (the Settings slider,
      // theme default 14px); the ladder multiplies that value instead of pinning
      // a hard-coded size, so changing the font in Settings always works.
      const FALLBACK_CHAT_PX = 14;
      const FALLBACK_CODE_PX = 11;
      // Browser-style ladder: Ctrl+= / Ctrl+- walk these steps, Ctrl+0 resets;
      // Ctrl+wheel walks the same steps.
      // Caps: sidebar 120%, conversation 150%, rail bubble 120%.
      const LADDER = [1, 1.1, 1.2, 1.25, 1.5];
      const SIDEBAR_MAX = 1.2;
      const CHAT_MAX = 1.5;
      const BUBBLE_MAX = 1.2;

      // The chat surface sizes its text from --dsh-content-font-size and derives
      // every markdown size (h1/h2/table/code) from the same variable, so the
      // ladder drives that one variable. The sidebar hard-codes 14px, so its
      // scale is the same ratio.
      const SIDEBAR_CSS = [
        `[${SIDEBAR_ATTR}] { font-size: calc(${BASE_PX}px * var(--owg-zoom, 1)) !important; }`,
        `[${SIDEBAR_ATTR}] ${DOM.sessionRow},`,
        `[${SIDEBAR_ATTR}] ${DOM.projectRow} { height: calc(32px * var(--owg-zoom, 1)) !important; }`,
        `[${SIDEBAR_ATTR}] ${DOM.meta} { font-size: calc(12px * var(--owg-zoom, 1)) !important; line-height: calc(20px * var(--owg-zoom, 1)) !important; }`,
        `[${SIDEBAR_ATTR}] ${DOM.time} { font-size: calc(10px * var(--owg-zoom, 1)) !important; line-height: calc(16px * var(--owg-zoom, 1)) !important; }`,
      ].join('\n');

      const log = (...args) => { try { console.info('[zoom]', ...args); } catch { /* ignore */ } };

      // 字体缩放总开关：模块常驻挂载，开关只决定是否生效。以前是整块
      // mount/unmount，设置页连点两次会在 fiber 卸载/重挂之间留下竞态，
      // 表现为「开关拨回去也放不大」；改成常驻 + 内部判定后不再有这一层。
      const enabled = () => flagOn('fontScale');

      function labelOf(ratio) {
        return `${Math.round(ratio * 100)}%`;
      }

      function nearestRatio(value) {
        let best = LADDER[0];
        let distance = Infinity;
        for (const step of LADDER) {
          const gap = Math.abs(step - value);
          if (gap < distance) { best = step; distance = gap; }
        }
        return best;
      }

      function storedRatio() {
        try {
          const stored = Number.parseFloat(localStorage.getItem(ZOOM_KEY));
          if (Number.isFinite(stored) && stored >= 1 && stored <= 2) return nearestRatio(stored);
        } catch { /* ignore */ }
        try {
          // Migrate the earlier Ctrl+wheel build, which stored a px size.
          const px = Number.parseFloat(localStorage.getItem(LEGACY_KEY));
          if (Number.isFinite(px) && px > 0) return nearestRatio(px / BASE_PX);
        } catch { /* ignore */ }
        return 1;
      }

      function themePx(name) {
        // DSH writes the theme values as inline variables on <body>; the inline
        // copy stays readable even while the plugin's !important rule wins the
        // cascade, so the Settings slider keeps driving the base size.
        try {
          const inline = document.body.style.getPropertyValue(name).trim();
          const inlinePx = Number.parseFloat(inline);
          if (Number.isFinite(inlinePx) && inlinePx > 0) return inlinePx;
        } catch { /* ignore */ }
        try {
          const rootValue = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
          const rootPx = Number.parseFloat(rootValue);
          if (Number.isFinite(rootPx) && rootPx > 0) return rootPx;
        } catch { /* ignore */ }
        if (document.getElementById(CHAT_STYLE_ID)) return null;
        try {
          const raw = window.getComputedStyle(document.body).getPropertyValue(name).trim();
          const parsed = Number.parseFloat(raw);
          if (Number.isFinite(parsed) && parsed > 0) return parsed;
        } catch { /* ignore */ }
        return null;
      }

      function chatBasePx() {
        return themePx('--dsh-content-font-size');
      }

      function chatCodePx() {
        return themePx('--dsh-code-font-size');
      }

      function chatStyle(px, codePx) {
        // 设置页「右侧阶梯不缩放」：不写正文缩放变量，撤掉旧覆盖。
        if (flagOn('stairNoScale')) {
          const stale = document.getElementById(CHAT_STYLE_ID);
          if (stale) stale.remove();
          return;
        }
        const existing = document.getElementById(CHAT_STYLE_ID);
        if (px === null || px === undefined) {
          if (existing) existing.remove();
          return;
        }
        let style = existing;
        if (!style) {
          style = document.createElement('style');
          style.id = CHAT_STYLE_ID;
          (document.head || document.documentElement).appendChild(style);
        }
        const code = Number.isFinite(codePx) && codePx > 0
          ? codePx
          : px * (FALLBACK_CODE_PX / FALLBACK_CHAT_PX);
        // Markdown sizes (h1/h2/table/code…) derive from --dsh-content-font-delta,
        // which itself derives from this variable, so one override scales all.
        style.textContent = `body { --dsh-content-font-size: ${px}px !important; --dsh-code-font-size: ${code}px !important; }`;
      }

      // The sidebar root has no stable data attribute: it is the smallest ancestor
      // that holds both the toggle button and the workspaces list.
      function sidebarRoot() {
        const toggle = document.querySelector('[data-sidebar-toggle]');
        const list = document.querySelector('[data-sidebar-list-area]');
        if (!toggle || !list) return null;
        let node = toggle;
        while (node && node !== document.body) {
          if (node.contains(list)) return node;
          node = node.parentElement;
        }
        return null;
      }

      function installStyle() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = SIDEBAR_CSS;
        (document.head || document.documentElement).appendChild(style);
      }

      // The toast hugs the title bar: measure the conversation tab strip (falling
      // back to the conversation region) and sit at its top edge, so the bubble
      // is as high as the content area allows without covering the tab labels.
      function tabAnchor() {
        const tabs = document.querySelector('[data-conversation-tabs]');
        if (tabs) {
          const rect = tabs.getBoundingClientRect();
          if (rect.width > 0) return { top: rect.top, line: rect.bottom, right: rect.right };
        }
        const region = document.querySelector('[data-conversation-region]');
        if (region) {
          const rect = region.getBoundingClientRect();
          if (rect.width > 0) return { top: rect.top, line: rect.top + 48, right: rect.right };
        }
        return null;
      }

      function toastElement() {
        let element = document.querySelector(`[${TOAST_ATTR}]`);
        if (element) return element;
        element = document.createElement('div');
        element.setAttribute(TOAST_ATTR, '');
        element.setAttribute('aria-hidden', 'true');
        element.style.cssText = [
          'position:fixed', 'top:64px', 'right:18px', 'left:auto',
          'transform:none', 'margin:0',
          'z-index:2147483647',
          'padding:5px 10px', 'border-radius:8px',
          'background:#ffffff', 'color:#6b7280',
          'border:1px solid rgba(15,23,42,.10)',
          'font-size:13px', 'font-weight:600', 'letter-spacing:.4px',
          'font-variant-numeric:tabular-nums',
          'pointer-events:none', 'opacity:0', 'transition:opacity .18s ease',
          'box-shadow:0 4px 12px rgba(15,23,42,.10)',
        ].join(';');
        document.body.appendChild(element);
        return element;
      }

      function placeBelowTabs(element) {
        // Top-right, against the title bar: the tab strip's top edge + 4px.
        // Clamp into the viewport so a short window can never push it off-screen.
        const anchor = tabAnchor();
        const wanted = anchor ? Math.round(anchor.top + 4) : 48;
        const ceiling = Math.max(8, window.innerHeight - 48);
        const top = Math.min(Math.max(wanted, 8), ceiling);
        element.style.top = `${top}px`;
        element.style.left = 'auto';
        element.style.right = '12px';
        element.style.transform = 'none';
      }

      let lastRoot = null;
      let lastScale = -1;

      function apply(ctx) {
        let disposed = false;
        let frame = 0;
        let toastTimer = 0;
        let basePx = 0;
        let codeBasePx = 0;
        let appliedKey = '';
        let ratio = storedRatio();

        // Inside apply() on purpose: it reads `ratio`. At module scope this was
        // line 972's `ReferenceError: ratio is not defined`, which took the
        // whole zoom section down as soon as the sidebar root existed.
        function syncSidebar() {
          const root = sidebarRoot();
          if (!root) return;
          // 总开关关闭或「侧边栏不缩放」：撤掉缩放标记，会话列表保持原始字号。
          if (!enabled() || flagOn('sidebarNoScale')) {
            if (lastRoot && lastRoot.hasAttribute(SIDEBAR_ATTR)) lastRoot.removeAttribute(SIDEBAR_ATTR);
            if (root.hasAttribute(SIDEBAR_ATTR)) root.removeAttribute(SIDEBAR_ATTR);
            lastRoot = null;
            lastScale = -1;
            return;
          }
          // The ratio is the source of truth here; reading --owg-zoom back from
          // computed style forced a style recalculation on every animation frame.
          const value = Math.min(ratio, SIDEBAR_MAX);
          if (root === lastRoot && value === lastScale) return;
          lastRoot = root;
          lastScale = value;
          root.setAttribute(SIDEBAR_ATTR, '');
        }

        // The ladder multiplies whatever DSH's font setting currently is. Read it
        // again on demand: the Settings slider may have moved since the last zoom.
        function refreshBase() {
          const content = chatBasePx();
          const code = chatCodePx();
          if (content) basePx = content;
          if (!basePx) basePx = FALLBACK_CHAT_PX;
          if (code) codeBasePx = code;
          if (!codeBasePx) codeBasePx = Math.round(basePx * (FALLBACK_CODE_PX / FALLBACK_CHAT_PX));
        }

        // One place turns (ratio, theme px, sub-flags) into the chat style. It
        // re-runs whenever the theme value or a sub-toggle changes, so flipping
        // a switch in Settings takes effect immediately instead of waiting for
        // the next wheel step. The key keeps repeated mutation ticks from
        // rewriting the <style> element while nothing actually changed.
        function applyChat() {
          if (!enabled()) {
            if (appliedKey !== 'off') {
              appliedKey = 'off';
              chatStyle(null);
              document.body.style.removeProperty('--owg-zoom');
              document.body.style.removeProperty('--owg-chat-zoom');
              document.body.style.removeProperty('--owg-bubble-zoom');
            }
            return;
          }
          if (ratio <= 1) {
            if (appliedKey !== 'theme') {
              appliedKey = 'theme';
              chatStyle(null);
            }
            return;
          }
          refreshBase();
          const scale = Math.min(ratio, CHAT_MAX);
          const px = Math.round(basePx * scale * 100) / 100;
          const code = Math.round(codeBasePx * scale * 100) / 100;
          const key = `${px}|${code}|${flagOn('stairNoScale') ? 'off' : 'on'}`;
          if (key === appliedKey) return;
          appliedKey = key;
          chatStyle(px, code);
        }

        const schedule = () => {
          if (disposed || frame) return;
          frame = window.requestAnimationFrame(() => {
            frame = 0;
            if (disposed) return;
            syncSidebar();
            // DSH can change its font size while a zoom override is applied;
            // re-read the theme value and re-scale so the setting keeps driving
            // the base size instead of being frozen at the previous value.
            applyChat();
          });
        };

        function announce(text) {
          const element = toastElement();
          if (!element.isConnected) document.body.appendChild(element);
          element.textContent = text;
          // The bubble is an indicator, not a zoomed surface: it keeps its own
          // fixed size (13px) at every ladder step.
          element.style.fontSize = '13px';
          element.style.padding = '5px 10px';
          element.style.borderRadius = '8px';
          placeBelowTabs(element);
          element.style.opacity = '1';
          window.clearTimeout(toastTimer);
          toastTimer = window.setTimeout(() => {
            try { element.style.opacity = '0'; } catch { /* ignore */ }
          }, TOAST_MS);
        }

        function zoomTo(next, speak) {
          ratio = nearestRatio(next);
          try { localStorage.setItem(ZOOM_KEY, String(ratio)); } catch { /* ignore */ }
          // 总开关关闭时只记住档位，不写任何缩放/气泡：
          if (!enabled()) { applyChat(); syncSidebar(); return; }
          // Conversation text may grow to 150%; the sidebar and the rail bubble stop
          // at 120% so the chrome never gets in the way of the transcript.
          const sidebar = Math.min(ratio, SIDEBAR_MAX);
          document.body.style.setProperty('--owg-zoom', String(sidebar));
          document.body.style.setProperty('--owg-chat-zoom', String(Math.min(ratio, CHAT_MAX)));
          document.body.style.setProperty('--owg-bubble-zoom', String(Math.min(ratio, BUBBLE_MAX)));
          applyChat();
          syncSidebar();
          if (speak) announce(labelOf(ratio));
          log('ratio ->', ratio, 'base ->', basePx, 'style ->', appliedKey || 'theme', 'sidebar ->', sidebar);
        }

        function step(direction, speak) {
          const index = LADDER.indexOf(ratio);
          const next = LADDER[Math.min(LADDER.length - 1, Math.max(0, index + direction))];
          if (next === ratio) { if (speak) announce(labelOf(ratio)); return; }
          zoomTo(next, speak);
        }

        // Ctrl+Tab cycles Sessions inside the current workspace group. Sidebar rows
        // are buttons; clicking the neighbour lets DSH's own router handle the
        // switch, so the plugin never touches Session state directly.
        // CSS-module class names carry a per-build hash (`wnFoaW_sessionRow`,
        // and something else after an upgrade), so match on the stable suffix
        // instead of the full literal. Archived rows additionally expose
        // `aria-description` (Rows.tsx sets it only for archived rows), which
        // survives a hash change too.
        function hasRowClass(element, suffix) {
          const classes = element.classList;
          for (let index = 0; index < classes.length; index += 1) {
            const name = classes[index];
            if (name === suffix || name.endsWith(`_${suffix}`)) return true;
          }
          return false;
        }

        function isArchivedRow(element) {
          return hasRowClass(element, 'archived') || element.hasAttribute('aria-description');
        }

        function sessionRowsInGroup() {
          // Archived sessions stay in the tree (the sidebar can show them), but
          // Ctrl+Tab is for the live list: skip archived rows so the cycle never
          // lands on a conversation that is parked away.
          const flat = [...document.querySelectorAll(`[role="treeitem"], ${DOM.sessionRow}, ${DOM.projectRow}`)]
            .filter((element) => element.offsetParent !== null)
            .filter((element) => !isArchivedRow(element));
          const active = flat.findIndex((element) => hasRowClass(element, 'sessionRow')
            && (hasRowClass(element, 'selected') || element.getAttribute('aria-current') === 'true'));
          if (active < 0) return [];
          let start = active;
          while (start > 0 && !hasRowClass(flat[start - 1], 'projectRow')) start -= 1;
          let end = active;
          while (end + 1 < flat.length && !hasRowClass(flat[end + 1], 'projectRow')) end += 1;
          return flat.slice(start, end + 1).filter((element) => hasRowClass(element, 'sessionRow'));
        }

        function cycleSession(direction) {
          const rows = sessionRowsInGroup();
          if (rows.length < 2) return false;
          const active = rows.findIndex((element) => hasRowClass(element, 'selected')
            || element.getAttribute('aria-current') === 'true');
          const index = active < 0 ? 0 : active;
          const target = rows[(index + direction + rows.length) % rows.length];
          if (!target) return false;
          target.click();
          return true;
        }

        // Wheel over the turn rail jumps to the neighbouring user command. The rail
        // is the vertical strip of right-aligned buttons carrying data-index; the
        // active turn is marked with aria-current, and clicking a dot is exactly
        // what DSH's turn navigator does.
        function railDots() {
          const scope = transcriptScroller() || document;
          return [...scope.querySelectorAll('button[data-index]')].filter((button) => {
            const rect = button.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && rect.right > window.innerWidth - 160;
          });
        }

        let lastRailWheelAt = 0;
        function railWheel(event) {
          // Cheap reject before touching the DOM: the rail hugs the right edge.
          if (event.clientX < window.innerWidth - 200) return false;
          const dots = railDots();
          if (dots.length === 0) return false;
          let left = Infinity;
          let right = -Infinity;
          let top = Infinity;
          let bottom = -Infinity;
          for (const dot of dots) {
            const rect = dot.getBoundingClientRect();
            left = Math.min(left, rect.left);
            right = Math.max(right, rect.right);
            top = Math.min(top, rect.top);
            bottom = Math.max(bottom, rect.bottom);
          }
          const x = event.clientX;
          const y = event.clientY;
          if (x < left - 30 || x > right + 30 || y < top - 30 || y > bottom + 30) return false;
          event.preventDefault();
          const now = Date.now();
          if (now - lastRailWheelAt < 100) return true;
          lastRailWheelAt = now;
          const direction = event.deltaY > 0 ? 1 : -1;
          const active = dots.findIndex((dot) => dot.getAttribute('aria-current') === 'true');
          const index = active < 0 ? (direction > 0 ? -1 : dots.length) : active;
          const target = dots[index + direction];
          if (target) target.click();
          return true;
        }

        const onKeyDown = (event) => {
          if (disposed || event.defaultPrevented) return;
          if (event.key === 'Tab' && event.ctrlKey && !event.metaKey && !event.altKey) {
            if (cycleSession(event.shiftKey ? -1 : 1)) {
              event.preventDefault();
              event.stopImmediatePropagation();
            }
            return;
          }
          // 总开关关闭：Ctrl+Tab 仍归页面控制，缩放快捷键不再响应。
          if (!enabled()) return;
          if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
          const key = event.key;
          const isPlus = key === '+' || key === '=' || key === 'Add'
            || event.code === 'Equal' || event.code === 'NumpadAdd';
          const isMinus = key === '-' || key === '_' || key === 'Subtract'
            || event.code === 'Minus' || event.code === 'NumpadSubtract';
          if (isPlus || isMinus) {
            event.preventDefault();
            event.stopPropagation();
            step(isPlus ? 1 : -1, true);
            return;
          }
          if (key === '0' || event.code === 'Digit0' || event.code === 'Numpad0') {
            event.preventDefault();
            event.stopPropagation();
            if (ratio === 1) { announce('100%'); return; }
            zoomTo(1, true);
          }
        };

        let lastWheelAt = 0;
        const onWheel = (event) => {
          if (disposed || event.defaultPrevented) return;
          if (event.ctrlKey && !event.metaKey && !event.altKey) {
            if (!enabled()) return;
            event.preventDefault();
            const now = Date.now();
            if (now - lastWheelAt < 60) return;
            lastWheelAt = now;
            step(event.deltaY < 0 ? 1 : -1, true);
            return;
          }
          if (!event.metaKey && !event.altKey) railWheel(event);
        };

        return ctx.effect(() => {
          installStyle();
          refreshBase();
          zoomTo(ratio, false);

          window.addEventListener('keydown', onKeyDown, { capture: true });
          window.addEventListener('wheel', onWheel, { passive: false, capture: true });
          window.addEventListener('resize', schedule);
          document.addEventListener('visibilitychange', schedule);

          // 总开关/子开关改变时立刻重算，不必刷新页面。
          const offFlags = onFlags(() => {
            lastRoot = null;
            lastScale = -1;
            // Force the next applyChat() to rewrite the style even when the
            // pixel value is unchanged: turning 「右侧阶梯不缩放」 back off has
            // to restore the override, not sit on the previous key.
            appliedKey = '';
            if (enabled()) zoomTo(ratio, false);
            else { applyChat(); syncSidebar(); }
          });

          let observer = null;
          let styleObserver = null;
          let reattach = () => {};
          if (typeof MutationObserver === 'function') {
            // Three watches, each on the narrowest node that can actually change
            // what we measure:
            //   • transcript host — new/removed content (not the whole body)
            //   • <body>/<html> style — the theme font size lives there, and an
            //     attributeFilter keeps inline styles in the transcript from
            //     waking this callback
            observer = new MutationObserver(() => {
              reattach();
              schedule();
            });
            reattach = observeTranscript(observer, { childList: true, subtree: true });
            styleObserver = new MutationObserver(schedule);
            const styleOptions = { attributes: true, attributeFilter: ['style'] };
            styleObserver.observe(document.body, styleOptions);
            styleObserver.observe(document.documentElement, styleOptions);
          }

          return () => {
            disposed = true;
            if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
            window.clearTimeout(toastTimer);
            window.removeEventListener('keydown', onKeyDown, { capture: true });
            window.removeEventListener('wheel', onWheel, { capture: true });
            window.removeEventListener('resize', schedule);
            document.removeEventListener('visibilitychange', schedule);
            if (observer) observer.disconnect();
            if (styleObserver) styleObserver.disconnect();
            offFlags();
            const style = document.getElementById(STYLE_ID);
            if (style) style.remove();
            chatStyle(null);
            const element = document.querySelector(`[${TOAST_ATTR}]`);
            if (element) element.remove();
            document.body.style.removeProperty('--owg-zoom');
            document.body.style.removeProperty('--owg-chat-zoom');
            document.body.style.removeProperty('--owg-bubble-zoom');
            const root = sidebarRoot();
            if (root) {
              root.removeAttribute(SIDEBAR_ATTR);
              root.style.removeProperty('--owg-zoom');
            }
            lastRoot = null;
            lastScale = -1;
            log('disposed');
          };
        }, 'zoom: lifecycle');
      }

      return { apply };
    })());

    // ===== balance =====
    part('balanceLeft', (() => {
    const CHIP_ATTR = 'data-dsh-balance-chip';
    const POLL_MS = 15000;
    const IDLE_MS = 3000;
    const MEASURE_MS = 400;
    const PENDING = '¥···';
    // Peak billing tier: Beijing weekdays 09:00–12:00 and 14:00–18:00, the same
    // windows the cost part uses; the dot it shows is red at peak, blue off it.
    const PEAK_COLOR = 'rgb(230,65,65)';
    const OFF_COLOR = 'rgb(65,118,230)';
    const FALLBACK_PEAK_WINDOWS = [[540, 720], [840, 1080]];
    let windowsCache = { at: 0, windows: FALLBACK_PEAK_WINDOWS };

    const log = (...args) => { try { console.info('[balance-chip]', ...args); } catch { /* ignore */ } };

    function group(amount) {
      const cents = Math.floor(amount * 100) / 100;
      const fixed = cents.toFixed(2);
      const [integer, fraction] = fixed.split('.');
      return `${Number(integer).toLocaleString()}.${fraction}`;
    }
    function format(amount) {
      const value = Number(amount);
      if (!Number.isFinite(value)) return '';
      if (value === 0) return '¥0.00';
      if (value < 0) return `-¥${Math.abs(value) > 0.01 ? group(Math.abs(value)) : '0.01'}`;
      if (value < 0.01) return '¥<0.01';
      return `¥${group(value)}`;
    }

    function pickWallet(balance) {
      const wallets = Array.isArray(balance.value) ? balance.value : [];
      const bonus = Array.isArray(balance.bonusWallets) ? balance.bonusWallets : [];
      const cny = wallets.find((wallet) => wallet.currency === 'CNY');
      if (cny) return cny;
      if (wallets.length > 0) return wallets[0];
      const bonusCny = bonus.find((wallet) => wallet.currency === 'CNY');
      if (bonusCny) return bonusCny;
      return bonus.length > 0 ? bonus[0] : undefined;
    }

    function launcherButton() {
      return document.querySelector('button[aria-haspopup="menu"][data-signed-out]');
    }

    function apply(ctx) {
      let text = PENDING;
      let disposed = false;
      let busy = false;
      let pollTimer = 0;
      let idleTimer = 0;
      let measureTimer = 0;
      let gateInstalled = false;

      const service = (name) => {
        try { const found = ctx.get(name); if (found) return found; } catch { /* ignore */ }
        return undefined;
      };

      const chip = document.createElement('span');
      chip.setAttribute(CHIP_ATTR, '');
      chip.setAttribute('aria-hidden', 'true');
      chip.style.cssText = [
        'position:fixed', 'z-index:2147482000', 'pointer-events:none',
        'transform:translateY(-50%)', 'font-size:12px', 'line-height:16px',
        'font-variant-numeric:tabular-nums', 'letter-spacing:.2px', 'white-space:nowrap',
        'color:var(--dsw-alias-label-tertiary,#9aa0a6)', 'opacity:.9', 'user-select:none',
        'display:none', 'align-items:center', 'gap:4px', 'max-width:180px',
      ].join(';');

      const dot = document.createElement('span');
      dot.setAttribute('data-dsh-balance-dot', '');
      dot.setAttribute('aria-hidden', 'true');
      dot.style.cssText = [
        // Keep the dot the size of the ¥ glyph: 1em tracks the chip font-size.
        // The chip is a flex row with align-items:center, so the dot and the ¥
        // share one horizontal axis without baseline hacks.
        'display:inline-block', 'width:1em', 'height:1em', 'border-radius:50%',
        'flex:none', 'background:#4176e6',
      ].join(';');

      const label = document.createElement('span');
      label.setAttribute('data-dsh-balance-text', '');
      label.textContent = text;

      chip.appendChild(dot);
      chip.appendChild(label);

      const setText = (next) => {
        if (next === text) return;
        text = next;
        label.textContent = next;
        refreshDot();
        log('text ->', next);
      };

      // The cost part publishes the live peak windows in the price cache; fall
      // back to the built-in DeepSeek windows until the first refresh lands.
      function peakWindows() {
        const now = Date.now();
        if (now - windowsCache.at < 60000) return windowsCache.windows;
        let windows = FALLBACK_PEAK_WINDOWS;
        try {
          const cached = JSON.parse(localStorage.getItem('one-word-gold:prices') || 'null');
          if (cached && Array.isArray(cached.peakWindows) && cached.peakWindows.length > 0) {
            windows = cached.peakWindows;
          }
        } catch { /* ignore */ }
        windowsCache = { at: now, windows };
        return windows;
      }

      function isPeakNow() {
        // Peak windows are Beijing time (UTC+8), Monday–Friday.
        const shifted = new Date(Date.now() + 8 * 3600 * 1000);
        const date = shifted.toISOString().slice(0, 10);
        const weekday = shifted.getUTCDay();
        let holidays = [];
        let workdays = [];
        try {
          const cached = JSON.parse(localStorage.getItem('one-word-gold:prices') || 'null');
          if (cached) {
            if (Array.isArray(cached.holidays)) holidays = cached.holidays;
            if (Array.isArray(cached.workdays)) workdays = cached.workdays;
          }
        } catch { /* ignore */ }
        const holiday = holidays.includes(date);
        const makeUp = workdays.includes(date);
        if (holiday && !makeUp) return false;
        if (!makeUp && (weekday === 0 || weekday === 6)) return false;
        const minutes = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
        return peakWindows().some((window) => Array.isArray(window) && minutes >= window[0] && minutes < window[1]);
      }

      function refreshDot() {
        const peak = isPeakNow();
        dot.style.background = peak ? PEAK_COLOR : OFF_COLOR;
        dot.style.display = text === '' ? 'none' : 'inline-block';
      }

      function measure() {
        refreshDot();
        const button = launcherButton();
        if (!button) {
          chip.style.display = 'flex';
          chip.style.left = '16px';
          chip.style.top = `${window.innerHeight - 28}px`;
          chip.style.right = 'auto';
          return;
        }
        const rect = button.getBoundingClientRect();
        const collapsed = button.getAttribute('data-collapsed') === 'true';
        const signedOut = button.getAttribute('data-signed-out') === 'true';
        const roomy = rect.width >= 90 && rect.height > 0;
        if (collapsed || signedOut || !roomy) { chip.style.display = 'none'; return; }
        chip.style.display = 'flex';
        chip.style.left = 'auto';
        chip.style.right = `${Math.max(4, Math.round(window.innerWidth - rect.right) + 14)}px`;
        chip.style.top = `${Math.round(rect.top + rect.height / 2)}px`;
      }

      function metadata() {
        let version = '0.2.2-rc.5';
        let locale = 'zh-CN';
        try {
          const boot = window.__DSH_BOOT__;
          if (boot && boot.release && typeof boot.release.version === 'string') version = boot.release.version;
        } catch { /* ignore */ }
        try {
          const localeService = service('locale');
          const active = localeService && localeService.getSnapshot && localeService.getSnapshot().active;
          if (typeof active === 'string' && active !== '') locale = active;
        } catch { /* ignore */ }
        return { version, locale, timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 };
      }

      async function readBalance() {
        if (busy || disposed) return;
        busy = true;
        try {
          const remote = service('remote.account')
            || (() => { try { return ctx.remote && ctx.remote.account; } catch { return undefined; } })();
          if (!remote || typeof remote.getBalance !== 'function') {
            log('account remote unreachable');
            setText('');
            measure();
            return;
          }
          const result = await remote.getBalance(metadata());
          if (disposed) return;
          if (!result || result.ok !== true) {
            const code = result && result.error && (result.error.code || result.error.kind);
            log('getBalance rejected', result && result.error);
            setText('');
            return;
          }
          const balance = result.value;
          if (!balance || balance.status !== 'ready') {
            log('balance not ready', balance && balance.status);
            return;
          }
          const wallet = pickWallet(balance);
          if (wallet === undefined) return;
          setText(format(wallet.balance));
          measure();
        } catch (error) {
          log('read threw', error && error.message);
          setText('');
          measure();
        } finally { busy = false; }
      }

      const kick = () => { if (!disposed) void readBalance(); };

      // One interval per timer, ever: the access gate can be installed again
      // after it closes (remote access toggled), and a second setInterval would
      // overwrite the first handle and leak a timer that nothing can clear.
      function ensureMeasureTimer() {
        if (disposed || measureTimer) return;
        measureTimer = window.setInterval(measure, MEASURE_MS);
      }

      function startPolling() {
        if (disposed || gateInstalled) return;
        gateInstalled = true;
        log('starting poll');
        kick();
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = window.setInterval(kick, POLL_MS);
        ensureMeasureTimer();
      }

      ctx.effect(() => {
        document.body.appendChild(chip);
        log('chip mounted');
        measure();

        const onVisibility = () => { if (document.visibilityState === 'visible') kick(); };
        const onResize = () => measure();
        let observer = null;
        const onMutations = () => {
          if (idleTimer) clearTimeout(idleTimer);
          idleTimer = window.setTimeout(() => { idleTimer = 0; kick(); }, IDLE_MS);
        };
        if (typeof MutationObserver === 'function') {
          // The balance read only needs to know that the sidebar changed shape;
          // streaming text is not a reason to re-read the wallet. Watching the
          // sidebar (not the whole body) keeps transcript streaming out of it.
          observer = new MutationObserver(onMutations);
          observer.observe(sidebarHost(), { childList: true, subtree: true });
        }
        window.addEventListener('resize', onResize);
        document.addEventListener('visibilitychange', onVisibility);

        // Mirror the account plugin's gate: read only while the host allows it.
        const remoteAccess = service('remoteAccess');
        let gateDisposer = null;
        if (remoteAccess && typeof remoteAccess.whenAccess === 'function') {
          try {
            gateDisposer = remoteAccess.whenAccess('account/watch', () => {
              startPolling();
              return () => {
                gateInstalled = false;
                if (pollTimer) clearInterval(pollTimer);
                if (measureTimer) clearInterval(measureTimer);
                pollTimer = 0; measureTimer = 0;
              };
            });
            log('gate installed');
          } catch (error) {
            log('gate failed, polling anyway', error && error.message);
            startPolling();
          }
        } else {
          log('remoteAccess unavailable, polling directly');
          startPolling();
        }
        // The launcher geometry exists before any read settles.
        ensureMeasureTimer();

        return () => {
          disposed = true;
          if (pollTimer) clearInterval(pollTimer);
          if (measureTimer) clearInterval(measureTimer);
          if (idleTimer) clearTimeout(idleTimer);
          if (observer) observer.disconnect();
          if (typeof gateDisposer === 'function') { try { gateDisposer(); } catch { /* ignore */ } }
          window.removeEventListener('resize', onResize);
          document.removeEventListener('visibilitychange', onVisibility);
          chip.remove();
          log('disposed');
        };
      }, 'balance-chip: lifecycle');
    }
      return { apply };
    })());

    // ===== cost =====
    part('balanceStair', (() => {
    const PRICES = {
      // CNY per 1M tokens. Off-peak is the discounted tier; the window is
      // Beijing weekdays 09:00–12:00 and 14:00–18:00 (peak), chosen per request
      // from that event's timestamp and refreshed from the pricing document.
      'deepseek-flash': { peak: { hit: 0.04, miss: 2, out: 8 }, off: { hit: 0.02, miss: 1, out: 4 } },
      // DeepSeek-V4-Pro: 9 / 0.30 / 27 at peak, half price off-peak.
      'deepseek-v4-pro': { peak: { hit: 0.30, miss: 9, out: 27 }, off: { hit: 0.15, miss: 4.5, out: 13.5 } },
      'deepseek-chat': { peak: { hit: 0.04, miss: 2, out: 8 }, off: { hit: 0.02, miss: 1, out: 4 } },
      'deepseek-reasoner': { peak: { hit: 1.0, miss: 4, out: 16 }, off: { hit: 0.5, miss: 2, out: 8 } },
      default: { peak: { hit: 0.04, miss: 2, out: 8 }, off: { hit: 0.02, miss: 1, out: 4 } },
    };

    // Cadence: the rail bubble's fee and the session total refresh five times a
    // second, so a hover never shows a stale ¥.
    const TICK_MS = 200;
    const TURN_ATTR = 'data-dsh-cost';
    const TOTAL_ATTR = 'data-dsh-cost-total';
    const log = (...args) => { try { console.info('[cost-chip]', ...args); } catch { /* ignore */ } };

    const price = (model, tier) => {
      const key = typeof model === 'string' ? model.toLowerCase() : '';
      for (const name of Object.keys(PRICES)) {
        if (name === 'default') continue;
        if (key.includes(name)) return PRICES[name][tier] || PRICES[name].peak;
      }
      const fallback = PRICES.default;
      return fallback[tier] || fallback.peak;
    };

    // Peak windows in Beijing minutes. The host refreshes them from the pricing
    // document's footnote; this default is the current published rule
    // (Monday–Friday 09:00–12:00 and 14:00–18:00). Chinese public holidays are
    // not tracked, so a holiday weekday prices as peak.
    let PEAK_WINDOWS = [[9 * 60, 12 * 60], [14 * 60, 18 * 60]];

    // A route that runs on this machine costs nothing. Decided from the event's
    // provider and model id, never from a user-maintained name list.
    const ZERO_RATE = { hit: 0, miss: 0, out: 0 };

    function isLocalRoute(provider, model) {
      const haystack = `${provider || ''} ${model || ''}`.toLowerCase();
      return /llama|ollama|local/.test(haystack);
    }

    function tierOf(timeMs) {
      const stamp = typeof timeMs === 'number' && Number.isFinite(timeMs) ? timeMs : Date.now();
      const beijing = new Date(stamp + 8 * 3600 * 1000);
      const day = beijing.getUTCDay();
      if (day < 1 || day > 5) return 'off';
      const minutes = beijing.getUTCHours() * 60 + beijing.getUTCMinutes();
      for (const [start, end] of PEAK_WINDOWS) {
        if (minutes >= start && minutes < end) return 'peak';
      }
      return 'off';
    }

    // ── daily price refresh ────────────────────────────────────────────────
    // The host half parses the official pricing document once per app start and
    // serves it at this route; the constants above stay as the offline fallback.
    const PRICES_ROUTE = '/one-word-gold/prices';
    const PRICES_CACHE_KEY = 'one-word-gold:prices';
    let pricesFetchedAt = 0;

    function mergePrices(models) {
      if (models === null || typeof models !== 'object') return 0;
      let applied = 0;
      for (const [model, tiers] of Object.entries(models)) {
        if (!tiers || !tiers.peak || !tiers.off) continue;
        PRICES[model.toLowerCase()] = tiers;
        applied += 1;
      }
      return applied;
    }

    function loadCachedPrices() {
      try {
        const raw = localStorage.getItem(PRICES_CACHE_KEY);
        if (raw === null) return;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.models) {
          mergePrices(parsed.models);
          pricesFetchedAt = typeof parsed.fetchedAt === 'number' ? parsed.fetchedAt : 0;
          if (Array.isArray(parsed.peakWindows) && parsed.peakWindows.length > 0) PEAK_WINDOWS = parsed.peakWindows;
        }
      } catch { /* keep the built-in table */ }
    }

    async function refreshPrices() {
      try {
        const response = await fetch(PRICES_ROUTE, { headers: { accept: 'application/json' } });
        if (!response.ok) return;
        const payload = await response.json();
        if (!payload || !payload.models) return;
        const applied = mergePrices(payload.models);
        if (Array.isArray(payload.peakWindows) && payload.peakWindows.length > 0) PEAK_WINDOWS = payload.peakWindows;
        pricesFetchedAt = typeof payload.fetchedAt === 'number' ? payload.fetchedAt : Date.now();
        try {
          localStorage.setItem(PRICES_CACHE_KEY, JSON.stringify({
            fetchedAt: pricesFetchedAt, models: payload.models, peakWindows: PEAK_WINDOWS,
          }));
        } catch { /* cache is best-effort */ }
        log('prices applied', applied, 'models, fetched', new Date(pricesFetchedAt).toISOString());
      } catch { /* keep the built-in table */ }
    }

    // ── cost formatting ────────────────────────────────────────────────────
    function formatPerTurn(amount) {
      if (!(amount >= 0.0005)) return '¥0';
      return `¥${amount.toFixed(3)}`;
    }
    function formatTotal(amount) {
      if (!(amount >= 0.005)) return '¥0.00';
      return `¥${amount.toFixed(2)}`;
    }
    // Token counts are what users actually compare between turns; keep them
    // short so they fit beside the price chip.
    function formatTokens(tokens) {
      const value = Number(tokens);
      if (!Number.isFinite(value) || value <= 0) return '0';
      if (value < 1000) return String(Math.round(value));
      if (value < 1e6) return `${(value / 1000).toFixed(1)}k`;
      return `${(value / 1e6).toFixed(2)}M`;
    }
    function turnTokens(bucket) {
      if (!bucket) return 0;
      return bucket.input + bucket.output + bucket.read + bucket.write;
    }

    function apply(ctx) {
      let cache = { sessionId: '', revision: -1, source: false, useByTurn: new Map(), totals: null };
      let tickTimer = 0;
      let disposed = false;

      loadCachedPrices();
      void refreshPrices();

      const service = (name) => {
        try { return ctx.get(name) || undefined; } catch { return undefined; }
      };

      const chip = (attr, css) => {
        const element = document.createElement('span');
        element.setAttribute(attr, '');
        element.style.cssText = [
          'position:fixed', 'z-index:2147482100', 'pointer-events:none',
          'font-size:11px', 'line-height:14px', 'font-variant-numeric:tabular-nums',
          'letter-spacing:.2px', 'white-space:nowrap', 'user-select:none',
          'color:var(--dsw-alias-label-tertiary,#9aa0a6)', 'opacity:.92',
          css || '',
        ].join(';');
        return element;
      };

      function activeSessionId() {
        const node = document.querySelector(`${DOM.conversation}[data-conversation-session]`);
        return node === null ? undefined : node.getAttribute('data-conversation-session') || undefined;
      }

      function countOf(value) {
        return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
      }

      // Adapters report usage either on the event or in the last streamed chunk,
      // and field names differ per provider, so both shapes are normalized.
      function normalizeUsage(raw) {
        if (!raw || typeof raw !== 'object') return undefined;
        const input = countOf(raw.inputTokens ?? raw.promptTokens);
        const output = countOf(raw.outputTokens ?? raw.completionTokens);
        if (input === undefined && output === undefined) return undefined;
        return {
          input: input ?? 0,
          output: output ?? 0,
          read: countOf(raw.cacheReadTokens ?? raw.cachedTokens) ?? 0,
          write: countOf(raw.cacheWriteTokens) ?? 0,
        };
      }

      function usageOf(event) {
        const direct = normalizeUsage(event && event.usage);
        if (direct) return direct;
        const stream = event && Array.isArray(event.stream) ? event.stream : null;
        if (!stream) return undefined;
        for (let index = stream.length - 1; index >= 0; index -= 1) {
          const record = stream[index];
          if (!record) continue;
          const found = normalizeUsage(record.usage || (record.chunk && record.chunk.usage));
          if (found) return found;
        }
        return undefined;
      }

      // Session events are envelopes: { type, seq, time, data }. The payload
      // (turn, usage, message, stream) lives under data, and the price tier is
      // chosen from that event's own timestamp.
      // The renderer only holds the turns it has lazily loaded, so summing here
      // misses older turns of a long session. Ask the host for every usage event
      // in the log and use the loaded window only while that is in flight.
      const USAGE_URL = '/one-word-gold/session-usage';
      let usageCache = { sessionId: '', rows: [], at: 0, revision: -1, gen: 0, pending: false };

      function askUsage(sessionId, revision) {
        if (usageCache.sessionId !== sessionId) {
          usageCache = { sessionId, rows: [], at: 0, revision: -1, gen: usageCache.gen, pending: false };
        }
        if (usageCache.pending) return;
        const now = Date.now();
        const changed = usageCache.revision !== revision;
        const stale = usageCache.at === 0 || now - usageCache.at > 15000;
        if (!changed && !stale) return;
        if (usageCache.at !== 0 && now - usageCache.at < 2000) return;
        usageCache.pending = true;
        fetch(`${USAGE_URL}?session=${encodeURIComponent(sessionId)}`)
          .then((response) => (response.ok ? response.json() : null))
          .then((data) => {
            if (!data || data.ok !== true || !Array.isArray(data.rows)) return;
            usageCache = { sessionId, rows: data.rows, at: Date.now(), revision, gen: usageCache.gen + 1, pending: false };
          })
          .catch(() => {})
          .then(() => { usageCache.pending = false; });
      }

      /** The loaded turns, in the same shape the host route returns. */
      function loadedRows(snapshot) {
        const rows = [];
        for (const entry of snapshot.entries || []) {
          if (!entry || entry.type !== 'event') continue;
          const event = entry.event;
          if (!event) continue;
          if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') continue;
          const payload = event.data || event;
          if (typeof payload.turn !== 'number') continue;
          const usage = usageOf(payload);
          if (!usage) continue;
          const source = payload.message && payload.message.source;
          rows.push({
            turn: payload.turn,
            model: source && typeof source.model === 'string' ? source.model : '',
            provider: source && typeof source.provider === 'string' ? source.provider : '',
            time: typeof event.time === 'number' ? event.time : 0,
            usage,
          });
        }
        return rows;
      }

      /**
       * Union of the host's whole-log rows and the renderer's loaded window,
       * deduplicated by the event they both describe. The host may lag one
       * attempt behind; the loaded window never covers older turns.
       */
      function mergeRows(hostRows, loadedRowsList) {
        const seen = new Set();
        const merged = [];
        for (const row of hostRows) merged.push(row);
        for (const row of hostRows) {
          const u = row.usage || {};
          seen.add(`${row.turn}|${row.time}|${u.input}|${u.output}|${u.read}|${u.write}`);
        }
        for (const row of loadedRowsList) {
          const u = row.usage || {};
          const key = `${row.turn}|${row.time}|${u.input}|${u.output}|${u.read}|${u.write}`;
          if (seen.has(key)) continue;
          seen.add(key);
          merged.push(row);
        }
        return merged;
      }

      function collect(sessionId) {
        const sessions = service('sessions');
        if (!sessions || typeof sessions.binding !== 'function') return null;
        let binding;
        try { binding = sessions.binding(sessionId); } catch { binding = undefined; }
        if (!binding || !binding.eventSource) return null;
        const snapshot = binding.eventSource.getSnapshot();
        if (!snapshot) return null;
        askUsage(sessionId, snapshot.revision);
        const fromHost = usageCache.sessionId === sessionId && usageCache.rows.length > 0;
        // Merge instead of replace: the host snapshot covers the whole log but
        // can be a couple of seconds old, while the loaded window already holds
        // the attempt that just finished. Without the union the newest fee sits
        // on the old value until the next host refresh.
        const loaded = loadedRows(snapshot);
        const rows = fromHost ? mergeRows(usageCache.rows, loaded) : loaded;
        const stamp = fromHost ? `${usageCache.gen}:${snapshot.revision}` : snapshot.revision;
        if (cache.sessionId === sessionId && cache.revision === stamp && cache.source === fromHost) return cache;
        const useByTurn = new Map();
        const turnModels = new Map();
        const totals = { cost: 0, input: 0, output: 0, read: 0, write: 0, attempts: 0 };
        for (const row of rows) {
          const turn = row.turn;
          if (typeof turn !== 'number') continue;
          const usage = row.usage;
          if (!usage) continue;
          const model = typeof row.model === 'string' && row.model !== '' ? row.model : undefined;
          const provider = typeof row.provider === 'string' && row.provider !== '' ? row.provider : undefined;
          const local = isLocalRoute(provider, model);
          const tier = local ? 'off' : tierOf(row.time);
          const rate = local ? ZERO_RATE : price(model, tier);
          const uncached = Math.max(0, usage.input - usage.read - usage.write);
          const cost = (usage.read * rate.hit + (uncached + usage.write) * rate.miss + usage.output * rate.out) / 1e6;
          const bucket = useByTurn.get(turn) || { cost: 0, input: 0, output: 0, read: 0, write: 0, attempts: 0, tier: undefined };
          bucket.tier = tier;
          bucket.cost += cost;
          bucket.input += uncached;
          bucket.output += usage.output;
          bucket.read += usage.read;
          bucket.write += usage.write;
          bucket.attempts += 1;
          totals.cost += cost;
          totals.input += uncached;
          totals.output += usage.output;
          totals.read += usage.read;
          totals.write += usage.write;
          totals.attempts += 1;
          useByTurn.set(turn, bucket);
          if (model) turnModels.set(turn, model);
        }
        cache = { sessionId, revision: stamp, source: fromHost, useByTurn, turnModels, totals };
        return cache;
      }

      function turnCost(bucket) {
        return bucket && bucket.attempts > 0 ? bucket.cost : 0;
      }

      function modelOf(sessionId) {
        const sessions = service('sessions');
        if (!sessions || typeof sessions.binding !== 'function') return undefined;
        try {
          const binding = sessions.binding(sessionId);
          const snapshot = binding && binding.session && binding.session.getSnapshot
            ? binding.session.getSnapshot()
            : undefined;
          const selection = snapshot && snapshot.modelSelection;
          return selection && selection.lastUsed ? selection.lastUsed.model : undefined;
        } catch { return undefined; }
      }

      // ── surfaces are positioned on scroll/resize, not every frame ────────
      // The transcript scrolls (and DSH auto-scrolls while a turn streams), so
      // the total chip re-measures once per frame *while scrolling*. It used to
      // run an unconditional rAF loop for as long as the chip was on screen,
      // which kept a 60 fps querySelectorAll alive on an idle window.
      let followHandle = 0;
      const turnChip = chip(TURN_ATTR);
      const totalChip = chip(TOTAL_ATTR, 'font-size:11.5px;');

      function bubbleElement() {
        return document.querySelector('nav [role="tooltip"][id]')
          || document.querySelector('[role="tooltip"][id]');
      }

      // The rail reuses ONE tooltip element (stable id) for every hovered turn:
      // moving the pointer between dots only rewrites its text and moves
      // aria-describedby to the new mark. So the id alone cannot say which turn
      // is being previewed — the mark currently carrying aria-describedby can.
      function turnOfBubble(bubble) {
        const id = bubble && bubble.id;
        if (!id) return -1;
        const mark = document.querySelector(`button[aria-describedby="${id}"]`);
        const label = mark ? mark.getAttribute('aria-label') || '' : '';
        const matched = /\d+/.exec(label);
        return matched ? Number(matched[0]) : -1;
      }

      // The rail bubble is DSH UI built from fixed type tokens:
      //   --dsw-font-xs-strong-13 (prompt line, 500 13/20)
      //   --dsw-font-xxs-12       (response line, 12/18)
      // Override those two tokens on the bubble element so the bubble follows the
      // zoom but never grows past 120%.
      function bubbleScale() {
        let ratio = 1;
        try {
          const stored = Number.parseFloat(localStorage.getItem('one-word-gold:zoom'));
          if (Number.isFinite(stored) && stored >= 1) ratio = stored;
        } catch { /* ignore */ }
        return Math.min(ratio, 1.2);
      }

      function newestTurnRow() {
        const rows = document.querySelectorAll('[data-chat-turn]');
        let newest = null;
        let newestTurn = -1;
        for (const row of rows) {
          const turn = Number(row.getAttribute('data-chat-turn')) || 0;
          if (turn >= newestTurn) { newest = row; newestTurn = turn; }
        }
        return newest;
      }

      function placeAt(el, top, right) {
        el.style.top = `${Math.round(top)}px`;
        el.style.right = `${Math.round(right)}px`;
        el.style.left = 'auto';
      }

      function placeTotal() {
        if (disposed || !totalChip.isConnected) return;
        const row = newestTurnRow();
        if (!row) return;
        const rect = row.getBoundingClientRect();
        placeAt(totalChip, rect.bottom - 26, window.innerWidth - rect.right + 18);
      }

      // Single-flight: any number of scroll events in one frame collapse into a
      // single measurement, and nothing runs while the page is still.
      function startFollow() {
        if (followHandle !== 0 || disposed) return;
        followHandle = requestAnimationFrame(() => { followHandle = 0; placeTotal(); });
      }

      // ── surface 1: rail hover bubble, top-right ──────────────────────────
      // The rail bubble is 1.5x its natural width. The tooltip is built on the
      // hover frame, so the first measurement can land before layout exists
      // (natural === 0); retrying on the following frames keeps the width from
      // silently staying at 100% until the next hover.
      const RAIL_WIDTH = 1.5;
      function applyRailWidth(bubble, natural, sizeKey) {
        const wide = Math.max(160, Math.min(Math.round(natural * RAIL_WIDTH), Math.round(window.innerWidth * 0.7)));
        bubble.style.setProperty('width', `${wide}px`, 'important');
        bubble.style.setProperty('min-width', `${wide}px`, 'important');
        bubble.style.setProperty('max-width', `${wide}px`, 'important');
        bubble.setAttribute('data-owg-rail-key', sizeKey);
        bubble.setAttribute('data-owg-rail-width', String(wide));
      }
      function scheduleRailRetry(bubble, sizeKey, attempt) {
        if (attempt > 12 || disposed) return;
        window.setTimeout(() => {
          if (disposed || bubbleElement() !== bubble) return;
          const chipShown = turnChip.parentNode === bubble && turnChip.style.display !== 'none';
          if (chipShown) turnChip.style.display = 'none';
          bubble.style.removeProperty('width');
          bubble.style.removeProperty('min-width');
          bubble.style.removeProperty('max-width');
          const natural = bubble.getBoundingClientRect().width;
          if (chipShown) turnChip.style.display = '';
          if (natural > 0) applyRailWidth(bubble, natural, sizeKey);
          else scheduleRailRetry(bubble, sizeKey, attempt + 1);
        }, attempt === 0 ? 16 : 60);
      }

      function decorateBubble(data, model) {
        const bubble = bubbleElement();
        if (!bubble) { turnChip.remove(); return; }
        const turn = turnOfBubble(bubble);
        if (turn < 0) { turnChip.remove(); return; }
        const bucket = data.useByTurn.get(turn);
        // A finished turn with no recorded attempt is unknown, not free: show the
        // fee chip only then. The width/zoom block below runs regardless, so the
        // bubble lands at its final 1.5x size on the first frame instead of
        // jumping later when the fee finally arrives mid-stream.
        const hasFee = !!bucket && bucket.attempts > 0;
        if (hasFee) {
          // Peak / off-peak marker + price + tokens, e.g. `峰 ¥0.012 · 3.2k tok`.
          const tierMark = bucket.tier === 'peak' ? t('cost.tierPeak') : t('cost.tierOff');
          turnChip.textContent = `${tierMark} ${formatPerTurn(turnCost(bucket))} · ${formatTokens(turnTokens(bucket))} tok`;
          // The fee lives inside the bubble as its first line, left aligned and
          // black; it keeps a fixed size so the conversation zoom never scales it.
          turnChip.style.cssText = [
            'display:block', 'position:static', 'width:auto', 'margin:0 auto 2px 0',
            'overflow:visible', 'text-align:left', 'font-size:11px', 'line-height:14px',
            'font-variant-numeric:tabular-nums', 'letter-spacing:.2px',
            'white-space:nowrap', 'user-select:none', 'pointer-events:none',
            'color:#0f1115', 'opacity:1',
          ].join(';');
          if (bubble.firstChild !== turnChip) bubble.insertBefore(turnChip, bubble.firstChild);
        } else {
          turnChip.remove();
        }
        // Bubble text follows the zoom up to 120%, then stops. The base sizes are
        // the agreed rail defaults: prompt 16/24, response 14/21.
        try {
          const s = bubbleScale();
          bubble.setAttribute('data-owg-rail-bubble', '');
          // Width changes inside the transcript trigger the browser's scroll
          // anchoring, which yanked the view a couple of commands upward while a
          // turn was streaming. Opt out for the bubble itself.
          bubble.style.overflowAnchor = 'none';
          bubble.style.setProperty('--dsw-font-xs-strong-13', `500 ${16 * s}px/${24 * s}px var(--dsw-font-family)`);
          bubble.style.setProperty('--dsw-font-xxs-12', `${14 * s}px/${21 * s}px var(--dsw-font-family)`);
          // The agreed rail width is 1.5x the bubble's natural size. The fee line
          // is hidden during the measurement below, so its text never widens the
          // bubble; the width is re-measured only when the turn, the zoom or the
          // pane width changes.
          // textContent length is deliberately NOT part of the key: while a turn
          // streams, each token would otherwise retrigger a measure + forced
          // width change, thrashing layout (and the browser's scroll anchoring)
          // on every chunk. Measuring once per turn keeps the first-frame width
          // stable for the rest of the stream.
          const sizeKey = `${turn}|${Math.round(s * 100)}|${Math.round(bubble.parentElement ? bubble.parentElement.clientWidth : 0)}`;
          if (bubble.getAttribute('data-owg-rail-key') !== sizeKey) {
            // Measure the bubble without the fee line: the chip is in normal flow
            // so it stays readable, but it must not widen the 1.5x target.
            const chipShown = turnChip.parentNode === bubble && turnChip.style.display !== 'none';
            if (chipShown) turnChip.style.display = 'none';
            // min-width was pinned by the previous apply as well; leaving it
            // behind made every re-measure grow off the 1.5x target instead of
            // the natural width.
            bubble.style.removeProperty('width');
            bubble.style.removeProperty('max-width');
            bubble.style.removeProperty('min-width');
            const natural = bubble.getBoundingClientRect().width;
            if (chipShown) turnChip.style.display = '';
            if (natural > 0) applyRailWidth(bubble, natural, sizeKey);
            else scheduleRailRetry(bubble, sizeKey, 0);
          }
        } catch { /* ignore */ }
        startFollow();
      }

      // ── surface 2: newest completed turn, session total ─────────────────
      function decorateTotal(data, model) {
        const newest = newestTurnRow();
        if (!newest) { totalChip.remove(); return; }
        const totals = data.totals || { input: 0, output: 0, read: 0, write: 0, attempts: 0 };
        const total = turnCost(totals);
        if (totals.attempts === 0) { totalChip.remove(); return; }
        totalChip.textContent = `${t('cost.session')} ${formatTotal(total)} · ${formatTokens(turnTokens(totals))} tok`;
        if (totalChip.parentNode !== document.body) document.body.appendChild(totalChip);
        const rect = newest.getBoundingClientRect();
        placeAt(totalChip, rect.bottom - 26, window.innerWidth - rect.right + 18);
        startFollow();
      }

      // ── cadence ──────────────────────────────────────────────────────────
      // The painter below extends the fast window on every mutation, so a
      // streaming turn still refreshes the fee line every 200 ms while a quiet
      // window settles down to one tick per second.
      function loop() {
        if (disposed) return;
        tickTimer = window.setTimeout(() => {
          tickTimer = 0;
          if (disposed) return;
          tick();
          loop();
        }, TICK_MS);
      }

      function tick() {
        if (disposed) return;
        const sessionId = activeSessionId();
        if (!sessionId) { turnChip.remove(); totalChip.remove(); return; }
        const data = collect(sessionId);
        if (!data) { turnChip.remove(); totalChip.remove(); return; }
        const model = modelOf(sessionId);
        try { decorateBubble(data, model); } catch (error) { log('bubble failed', error && error.message); }
        try { decorateTotal(data, model); } catch (error) { log('total failed', error && error.message); }
      }

      ctx.effect(() => {
        log('cost chip mounted');
        // The rail bubble is created on hover and would otherwise stay at its
        // natural width until the next tick before the 1.5x width lands — that
        // late resize is the flicker. Paint it on the mutation instead: the
        // observer callback runs before the next paint, so the first frame the
        // user sees already has the final width. The 200ms tick then keeps the
        // fee and width fresh while the turn streams.
        let painted = '';
        let paintFrame = 0;
        const paint = () => {
          paintFrame = 0;
          if (disposed) return;
          try { tick(); } catch (error) { log('paint failed', error && error.message); }
        };
        const painter = typeof MutationObserver === 'function'
          ? new MutationObserver(() => {
            const bubble = bubbleElement();
            if (!bubble) return;
            // A new node, a different turn (the tooltip is reused while the
            // pointer moves between dots), or React replacing the children all
            // mean the fee line is missing or stale. Repaint before the next
            // frame so the first visible frame already carries the right ¥.
            const key = `${bubble.id || ''}|${turnOfBubble(bubble)}`;
            const chipMissing = turnChip.parentNode !== bubble;
            if (key === painted && !chipMissing) return;
            painted = key;
            if (paintFrame === 0) paintFrame = window.requestAnimationFrame(paint);
          })
          : null;
        if (painter) {
          painter.observe(document.body, {
            childList: true,
            subtree: true,
            // Moving between marks rewrites aria-describedby; without this the
            // reused tooltip never looks like it changed.
            attributes: true,
            attributeFilter: ['aria-describedby'],
          });
        }
        const onFollow = () => startFollow();
        document.addEventListener('scroll', onFollow, { capture: true, passive: true });
        window.addEventListener('resize', onFollow);
        loop();
        return () => {
          disposed = true;
          if (tickTimer) clearTimeout(tickTimer);
          if (painter) painter.disconnect();
          if (paintFrame) cancelAnimationFrame(paintFrame);
          if (followHandle) cancelAnimationFrame(followHandle);
          document.removeEventListener('scroll', onFollow, true);
          window.removeEventListener('resize', onFollow);
          turnChip.remove();
          totalChip.remove();
          log('disposed');
        };
      }, 'cost-chip: lifecycle');
    }
      return { apply };
    })());

    // ===== transcript export =====
    part('exportTxt', (() => {
      // The Host route reads the durable session log and answers plain text with
      // an RFC 5987 filename, so the browser never parses session records.
      async function save(sessionId) {
        const response = await fetch(`/one-word-gold/session-txt?session=${encodeURIComponent(sessionId)}`);
        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          throw new Error(`${response.status} ${detail.slice(0, 200)}`.trim());
        }
        const blob = await response.blob();
        const disposition = response.headers.get('content-disposition') || '';
        const matched = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
        const filename = matched ? decodeURIComponent(matched[1]) : `session-${sessionId.slice(8, 16)}.txt`;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.rel = 'noopener';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
        return filename;
      }

      function notify(scope, text, success) {
        try {
          if (scope.contextMenus && typeof scope.contextMenus.notify === 'function') {
            scope.contextMenus.notify(text, success);
            return;
          }
        } catch { /* fall through to the console */ }
        console.log('[one-word-gold]', text);
      }

      const React = require('react');

      // A small document glyph: a page with a folded corner and text lines.
      function DocumentIcon() {
        return React.createElement('svg', {
          width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.2,
          strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        },
          React.createElement('path', { d: 'M4.3 1.9h4.9l2.5 2.5v9.7H4.3z' }),
          React.createElement('path', { d: 'M9.2 1.9v2.6h2.5' }),
          React.createElement('path', { d: 'M6.1 7.7h3.8' }),
          React.createElement('path', { d: 'M6.1 9.7h3.8' }),
          React.createElement('path', { d: 'M6.1 11.7h2.4' }),
        );
      }

      function apply(ctx) {
        // The menu supports an icon slot keyed by `action.icon.key`; register the
        // renderer once for this plugin's key.
        try {
          ctx.slots.inject('contextMenu.icon', function* () {
            yield ctx.slots.register(
              { name: 'contextMenu.icon', key: 'one-word-gold.export-txt' },
              DocumentIcon,
            );
          });
        } catch (error) {
          console.warn('[one-word-gold] icon slot registration failed', error && error.message);
        }

        ctx.inject(['contextMenus'], (scope) => {
          scope.effect(() => scope.contextMenus.register({
            id: 'one-word-gold.export-txt',
            // The Session header's "more actions" menu; the host owns the trigger.
            target: 'sessionHeader',
            order: 110,
            resolve: ({ sessionId }) => [{
              id: 'export-txt',
              label: t('export.label'),
              icon: { key: 'one-word-gold.export-txt' },
              run: async () => {
                try {
                  const filename = await save(sessionId);
                  notify(scope, `${t('export.saved')}: ${filename}`, true);
                } catch (error) {
                  const reason = error && error.message ? error.message : String(error);
                  notify(scope, `${t('export.failed')}${reason}`, false);
                }
              },
            }],
          }), 'one-word-gold: transcript menu');
        });
      }

      return { apply };
    })());

    // ===== 删除会话 =====
    part('deleteSession', (() => {
      function notify(scope, text, success) {
        try {
          if (scope.contextMenus && typeof scope.contextMenus.notify === 'function') {
            scope.contextMenus.notify(text, success);
            return;
          }
        } catch { /* fall through to the console */ }
        console.log('[one-word-gold]', text);
      }

      async function remove(sessionId, scope, ctx) {
        const ok = window.confirm(`${t('delete.confirm')}\n\n${sessionId}\n\n${t('delete.hint')}`);
        if (!ok) return;
        // Export first: deleting moves the session folder out of the store.
        let savedPath = '';
        try {
          const exported = await fetch(
            `/one-word-gold/session-txt?session=${encodeURIComponent(sessionId)}&save=1`,
            { headers: { 'accept-language': navigator.language || '' } },
          );
          const data = await exported.json().catch(() => ({}));
          if (data && data.ok && data.path) savedPath = data.path;
        } catch { /* the export is best effort; the delete still proceeds */ }
        const response = await fetch('/one-word-gold/session-delete', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) {
          notify(scope, `${t('delete.failed')}${result.error || response.status}`, false);
          return;
        }
        const base = `${t('delete.done')} (${String(sessionId).slice(8, 16)}…)`;
        notify(scope, savedPath ? `${base} · ${t('delete.saved')} ${savedPath}` : base, true);
        // Refresh the sidebar list in place; a full page reload is the last resort
        // for hosts that do not expose the Session client service.
        if (!refreshSidebar(ctx, sessionId)) window.setTimeout(() => window.location.reload(), 900);
      }

      /**
       * Drop the deleted Session from the client list and pull the Host baseline
       * again, so the sidebar loses the row without reloading the whole app.
       * @returns true when the Session service handled the removal.
       */
      function refreshSidebar(ctx, sessionId) {
        let sessions;
        try { sessions = ctx && typeof ctx.get === 'function' ? ctx.get('sessions') : undefined; } catch { sessions = undefined; }
        if (!sessions) return false;
        // Remember the title before the row disappears: the DOM check below uses
        // it to catch a sidebar that kept the row after the store dropped it.
        let title = '';
        try {
          const list = sessions.list && typeof sessions.list.getSnapshot === 'function'
            ? sessions.list.getSnapshot()
            : null;
          const summary = list && list.byId ? list.byId[sessionId] : undefined;
          title = String((summary && (summary.displayTitle || summary.title)) || '');
        } catch { /* ignore */ }
        // Drop the row locally first, then pull the Host baseline. The Host may
        // still list the folder it just moved, so drop it again after the pull;
        // otherwise the sidebar row comes straight back and looks unrefreshed.
        const drop = () => {
          try {
            if (typeof sessions.handleSessionRemoved === 'function') sessions.handleSessionRemoved(sessionId);
          } catch (error) {
            console.warn('[one-word-gold] session removal not applied', error);
          }
        };
        const rowStuck = () => {
          try {
            const list = sessions.list && typeof sessions.list.getSnapshot === 'function'
              ? sessions.list.getSnapshot()
              : null;
            if (list && list.byId && list.byId[sessionId]) return true;
          } catch { /* fall through to the DOM check */ }
          if (!title) return false;
          try {
            return [...document.querySelectorAll(DOM.sessionRow)]
              .some((row) => String(row.textContent || '').includes(title));
          } catch {
            return false;
          }
        };
        const reloadIfStuck = () => {
          // Last resort: the sidebar still shows the deleted row (the list or
          // its derived view did not apply the removal). Reload once so the
          // sidebar is guaranteed to be rebuilt from the Host.
          window.setTimeout(() => { if (rowStuck()) window.location.reload(); }, 600);
        };
        drop();
        try {
          if (typeof sessions.refresh === 'function') {
            void Promise.resolve(sessions.refresh()).then(drop).then(reloadIfStuck).catch((error) => {
              console.warn('[one-word-gold] session list refresh failed', error);
              reloadIfStuck();
            });
          }
        } catch (error) {
          console.warn('[one-word-gold] session list refresh failed', error);
        }
        return true;
      }

      function action(sessionId, scope, ctx, extra) {
        return {
          id: 'delete-session',
          label: t('delete.label'),
          run: async () => {
            try {
              await remove(sessionId, scope, ctx);
            } catch (error) {
              const reason = error && error.message ? error.message : String(error);
              notify(scope, `${t('delete.failed')}${reason}`, false);
            }
          },
          ...extra,
        };
      }

      function apply(ctx) {
        ctx.inject(['contextMenus'], (scope) => {
          // Row menu only: the 更多操作 menu no longer carries a delete entry.
          scope.effect(() => scope.contextMenus.register({
            id: 'one-word-gold.delete-session',
            target: 'session',
            order: 900,
            resolve: ({ sessionId }) => [action(sessionId, scope, ctx)],
          }), 'one-word-gold: delete session (row)');
        });
      }

      return { apply };
    })());

    // ===== 聊天框：Enter 发送 / Alt+Enter 换行 =====
    parts.push((() => {
      const EDITABLE = 'input, textarea, [contenteditable="true"], [contenteditable=""]';

      function editableOf(node) {
        const el = node && node.nodeType === 1 ? node : (node && node.parentElement ? node.parentElement : null);
        if (!el || typeof el.closest !== 'function') return null;
        return el.closest(EDITABLE);
      }

      function isEnter(event) {
        return event.key === 'Enter' || event.code === 'Enter' || event.keyCode === 13;
      }

      /**
       * Present the Alt+Enter as a Shift+Enter so DSH's keymap takes its
       * `event.shiftKey === true` branch: no submit, the browser inserts the
       * line break natively. Alt has to be cleared as well, because the keymap
       * checks `altKey` first and would swallow the event outright. The event
       * object is shared by every listener, so rewriting it once covers Lexical
       * and DSH's own gesture layer.
       */
      function asShiftEnter(event) {
        try {
          Object.defineProperty(event, 'shiftKey', { configurable: true, get: () => true });
          Object.defineProperty(event, 'altKey', { configurable: true, get: () => false });
        } catch { /* keep DSH's default handling when the event is frozen */ }
      }

      function onKeyDown(event) {
        if (!isEnter(event)) return;
        // Shift+Enter already breaks the line, Ctrl/Cmd+Enter submits: both keep
        // working untouched. Only the plain Alt+Enter combination is rewritten.
        if (!event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) return;
        if (event.isComposing) return;
        if (!editableOf(event.target)) return;
        asShiftEnter(event);
      }

      function apply(ctx) {
        ctx.effect(() => {
          window.addEventListener('keydown', onKeyDown, true);
          return () => {
            window.removeEventListener('keydown', onKeyDown, true);
          };
        }, 'one-word-gold: composer enter keys');
      }

      return { apply };
    })());

    // ===== 设置快捷键兜底：Ctrl+, 没反应时自己把设置打开 =====
    // DSH 自己注册了 settings.open（账号菜单里的「设置」写着 Ctrl+,），但这个版本
    // 按下后不会打开面板。这里在捕获阶段监听，先于任何 stopPropagation 拿到事件，
    // 再走真实入口「账号菜单 → 设置」打开；DSH 真处理了就不重复打开。
    // 只认桌面端的默认组合 Ctrl+,：Ctrl+Alt+, 是网页端变体，在桌面端不是默认键，
    // 不做额外绑定，免得和用户自己的快捷键冲突。
    parts.push((() => {
      const isComma = (event) => event.code === 'Comma' || event.key === ',' || event.key === '、';
      // keydown 与 keyup 共用：DSH 若在 keydown 的捕获阶段把事件 stopPropagation
      // 掉，keyup 仍会到达这里，所以两条通道都挂，用时间去重避免开两次。
      let lastTry = 0;
      function tryOpen() {
        const now = Date.now();
        if (now - lastTry < 250) return;
        lastTry = now;
        // 不因为 defaultPrevented 直接放弃：DSH 可能只做了 preventDefault 却没打开面板。
        window.setTimeout(() => {
          if (settingsDialogOpen()) return;
          openSettingsPanel();
        }, 80);
      }
      function onKey(event) {
        if (!(event.ctrlKey || event.metaKey)) return;
        // Alt / Shift 组合留给别的用途，这里只认裸 Ctrl+,。
        if (event.altKey || event.shiftKey) return;
        if (!isComma(event)) return;
        tryOpen();
      }
      function apply(ctx) {
        ctx.effect(() => {
          window.addEventListener('keydown', onKey, true);
          window.addEventListener('keyup', onKey, true);
          return () => {
            window.removeEventListener('keydown', onKey, true);
            window.removeEventListener('keyup', onKey, true);
          };
        }, 'one-word-gold: settings shortcut fallback');
      }
      return { apply };
    })());

    // ===== 整理工作区（按钮已隐藏，功能保留） =====
    // 按钮按要求收起：不再往「更多操作」里挂菜单项。功能本身完整保留 ——
    // 宿主路由 /one-word-gold/workspace-organize 不动，客户端调用逻辑照旧，
    // 需要时在开发者工具里执行 window.__oneWordGold.organize() 即可触发。
    // 规则不变：工作区根目录里不属于交付物的文件移入 归档/<类>，目录与点文件不动。
    parts.push((() => {
      // 设置里的按钮不带会话 id，这里从当前会话区域补上；宿主路由要求合法
      // sessionId 才能定位工作区根目录。
      function activeSessionId() {
        const node = document.querySelector(`${DOM.conversation}[data-conversation-session]`);
        return node ? node.getAttribute('data-conversation-session') || '' : '';
      }

      async function organize(sessionId) {
        const id = sessionId || activeSessionId();
        if (!id) throw new Error(t('organize.noSession'));
        const response = await fetch('/one-word-gold/workspace-organize', {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ sessionId: id }),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok || !body.ok) throw new Error(body.error || String(response.status));
        const moved = Array.isArray(body.moved) ? body.moved.length : 0;
        const errors = Array.isArray(body.errors) ? body.errors.length : 0;
        const summary = moved === 0
          ? t('organize.empty')
          : t('organize.moved', { n: moved }) + (errors > 0 ? ` (${errors} ${t('organize.failedCount')})` : '');
        console.log('[one-word-gold]', summary);
        return { moved, errors, summary };
      }

      function apply(ctx) {
        const merged = Object.assign({}, window.__oneWordGold, { organize });
        window.__oneWordGold = merged;
        ctx.effect(() => () => {
          if (window.__oneWordGold === merged) {
            if (merged.organize === organize) {
              const rest = Object.assign({}, merged);
              delete rest.organize;
              if (Object.keys(rest).length === 0) delete window.__oneWordGold;
              else window.__oneWordGold = rest;
            }
          }
        }, 'one-word-gold: organize api');
      }

      return { apply };
    })());

    // ===== 更多操作：隐藏内置「反馈」行 =====
    // The context menu has no unregister API and its rows carry no per-entry id,
    // so the built-in feedback row is matched by its localized label and hidden
    // in the DOM as soon as the menu appears.
    parts.push((() => {
      const MENU_ATTR = 'data-context-menu';
      const MARK = 'data-owg-hidden';
      // Every `menu.feedback` label the built-in export plugin ships (zh, en, ja,
      // es, fr, de, ru, pt); an unknown locale falls back to the prefix test.
      const FEEDBACK = new Set([
        '反馈', 'Feedback', 'フィードバック', 'Comentarios', 'Commentaires',
        'Rückmeldung', 'Обратная связь', 'Comentários',
      ]);

      function isFeedbackLabel(label) {
        if (!label) return false;
        if (FEEDBACK.has(label)) return true;
        return /^反馈/.test(label) || /^feedback$/i.test(label);
      }

      function hideRow(row) {
        const wrap = row.parentElement;
        const peers = wrap && typeof wrap.querySelectorAll === 'function'
          ? wrap.querySelectorAll('[role="menuitem"]')
          : null;
        // Hide the wrapper only when it wraps this single row (that also removes
        // its separator); otherwise hide the row alone.
        const target = peers && peers.length > 1 ? row : (wrap || row);
        if (!target || target.getAttribute(MARK) === '1') return false;
        target.setAttribute(MARK, '1');
        target.style.display = 'none';
        const previous = target.previousElementSibling;
        if (previous && previous.getAttribute('role') === 'separator') previous.style.display = 'none';
        return true;
      }

      function sweep(menu) {
        if (!menu || typeof menu.querySelectorAll !== 'function') return false;
        let changed = false;
        for (const row of menu.querySelectorAll('[role="menuitem"]')) {
          const label = (row.textContent || '').replace(/\s+/g, ' ').trim();
          if (isFeedbackLabel(label) && hideRow(row)) changed = true;
        }
        return changed;
      }

      function apply(ctx) {
        ctx.effect(() => {
          // The menu is created in one React commit. A MutationObserver callback
          // runs as a microtask *before* the frame paints, so hiding the row here
          // means it is never visible — the old 200 ms gate let it flash first.
          const menuOf = (node) => {
            if (!node || node.nodeType !== 1) return null;
            if (typeof node.matches === 'function' && node.matches(`[${MENU_ATTR}]`)) return node;
            if (typeof node.closest === 'function') {
              const outer = node.closest(`[${MENU_ATTR}]`);
              if (outer) return outer;
            }
            if (typeof node.querySelector === 'function') return node.querySelector(`[${MENU_ATTR}]`);
            return null;
          };
          // 菜单是挂在 body 下的 portal，React 可能分两次提交（先容器、后内容），
          // 所以这里必须保留 subtree；改成只看直接子节点会让「反馈」行闪一下。
          const observer = typeof MutationObserver === 'function'
            ? new MutationObserver((records) => {
              for (const record of records) {
                if (record.addedNodes.length === 0) continue;
                for (const node of record.addedNodes) {
                  const menu = menuOf(node);
                  if (menu) sweep(menu);
                }
              }
            })
            : null;
          if (observer) observer.observe(document.body, { childList: true, subtree: true });
          // A menu that is already open when this part mounts.
          for (const menu of document.querySelectorAll(`[${MENU_ATTR}]`)) sweep(menu);
          return () => {
            if (observer) observer.disconnect();
          };
        }, 'one-word-gold: hide feedback row');
      }

      return { apply };
    })());

    // ===== start at login (Settings -> General, second row) =====
    parts.push((() => {
      const React = require('react');
      const h = React.createElement;
      const NS = 'one-word-gold';
      function Switch({ checked, busy, onToggle, label }) {
        const width = 36;
        const height = 20;
        const knob = 16;
        return h('button', {
          type: 'button',
          role: 'switch',
          'aria-checked': checked ? 'true' : 'false',
          'aria-label': label,
          disabled: busy,
          onClick: onToggle,
          style: {
            flex: 'none',
            position: 'relative',
            width,
            height,
            padding: 0,
            border: 'none',
            borderRadius: height / 2,
            cursor: busy ? 'default' : 'pointer',
            opacity: busy ? 0.6 : 1,
            background: checked ? 'var(--dsw-alias-brand-primary, #4d6bfe)' : 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.28))',
            transition: 'background .16s ease',
          },
        }, h('span', {
          style: {
            position: 'absolute',
            top: (height - knob) / 2,
            left: checked ? width - knob - 2 : 2,
            width: knob,
            height: knob,
            borderRadius: '50%',
            background: '#fff',
            boxShadow: '0 1px 2px rgba(0,0,0,.25)',
            transition: 'left .16s ease',
          },
        }));
      }

      function AutostartRow() {
        const [state, setState] = React.useState({ loading: true, enabled: false, busy: false, supported: true, error: '' });
        React.useEffect(() => {
          let alive = true;
          fetch('/one-word-gold/autostart', { headers: { accept: 'application/json' }, cache: 'no-store' })
            .then((response) => (response.ok ? response.json() : null))
            .then((body) => {
              if (!alive) return;
              setState({
                loading: false,
                busy: false,
                enabled: !!(body && body.enabled),
                supported: !(body && body.supported === false),
                error: body && body.ok === false ? String(body.error || '') : '',
              });
            })
            .catch((failure) => {
              if (!alive) return;
              setState({ loading: false, busy: false, enabled: false, supported: true, error: String(failure && failure.message ? failure.message : failure) });
            });
          return () => { alive = false; };
        }, []);

        async function toggle() {
          if (state.busy) return;
          const next = !state.enabled;
          setState((previous) => ({ ...previous, busy: true, enabled: next, error: '' }));
          try {
            const response = await fetch('/one-word-gold/autostart', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ enabled: next }),
            });
            const body = await response.json().catch(() => ({}));
            if (!response.ok || !body.ok) throw new Error(body.error || String(response.status));
            setState({ loading: false, busy: false, enabled: !!body.enabled, supported: true, error: '' });
          } catch (failure) {
            const reason = failure && failure.message ? failure.message : String(failure);
            setState((previous) => ({ ...previous, busy: false, enabled: !next, error: `${t('autostart.failed')}${reason}` }));
          }
        }

        const status = state.loading ? '' : (state.enabled ? t('autostart.on') : t('autostart.off'));
        return h('div', {
          'data-owg-autostart': '',
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: '16px 0',
            fontSize: 14,
            lineHeight: '22px',
            color: 'var(--dsw-alias-label-primary, inherit)',
            borderBottom: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.16))',
          },
        },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('span', null, t('autostart.label')),
            status ? h('span', {
              style: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #9aa0a6)' },
            }, status) : null),
          h('div', { style: { fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, #b6b6b6)' } },
            state.supported ? t('autostart.hint') : t('autostart.unsupported')),
          state.error ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-danger, #e5534b)' } }, state.error) : null),
        h(Switch, {
          checked: state.enabled,
          busy: state.loading || state.busy || !state.supported,
          label: t('autostart.label'),
          onToggle: toggle,
        }));
      }

      function apply(ctx) {
        ctx.slots.inject('settings.general.item', () => ctx.slots.register({
          name: 'settings.general.item',
          id: 'one-word-gold-autostart',
          // General rows sort by order: language 0, appearance 10, font-size 11,
          // transcript-view 12, developer-tools 15, shortcuts 16, link-opening 17,
          // composer-enter 20, performance-usage 30, update rows 95/100. Order 1
          // therefore sits directly under the first row, as requested.
          order: 1,
          locale: NS,
        }, AutostartRow));
      }

      return { apply };
    })());

    // ===== 设置页：一言千金（齿轮图标 + 纵列开关）=====
    parts.push((() => {
      const React = require('react');
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
      const Switch = primitives.Switch;
      const NS = 'one-word-gold';

      // 设置导航图标：桌面的 OneWorldGold.ico（转成 64px PNG 内联，避免额外的
      // 资源路由；客户端的包资源路由只认 svg/png/webp/jpg）。
      const SETTINGS_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAR/0lEQVR4nO1aCXCd1XU+5977///bJS8SxAa8sJTFrBK2A2ksd5JpM2VNeIoxgQAFjEsoS0IICUQWDGWAZCiYwcFAy2LSQYKkKSTNtEkkk5ZgW17AC8bGBi/Y4EV6etL/3r/dezvn/u/JwvEmG9q0ozN+fk//Xc9yz/nOuT/AMA3TMA3TMA3TMA3TMA3TnzzpjmlCa0D4/0BatzDDUMc00dYGXOs8b2lpYfB/nbQGNJ+WFmaYrPxt2oB+5/lQtEhj6HvdukedLV1X3Lrp97NHVNeBPzlttsB+Nbj3hretvOWUj9++8uZdK7/+o61LL/9Zz+pvvPjem99sMH0HWUJHxzRB31uWzLhM77pcb14046+0BrPeoe6PLIv2uK82caiT7JspmrQVEFsVANAHVq16PJOD5XY2PSkHGKFb+qDYvTurEB/sefLJJdbF58/LM9V7vZIbz0+nuKWkglyaQ6GI7wqR00ZQc/as0dRUr+kbIbxIlZREZl2DCL/WeqEm4UyfvjA68B4BaX+trftux8NnPs8R2yX93rxs9rkO670k0t75KoSTEKMEYyxBa2sdeVoL+rkWtcxlM3CaUhL6XRrK/ESSM9+3Fh/z6stfhFZU8YbJ8vcwAKBx69KLlyRsdY7WHKSuuf/3655raW5GSVaHrbHwB/Wvio8jLozefeO2sUnbHXlc4/yVe8+Ph8G7OdOIoD7ouvqclFO+R8nyJZkkQhhp8H1FmwBZWYIx2o8Gx2ZA6i15MgI0yzLQKEeNSFi7uvHbx01ufwRW5y2c1B4MZoY22/HzW2rHj9mwIWGrkVGkZU3G4eXAWe6FmQfGNT7TTkeGjGbOnDVYVUqVNnTdWVPrbFzsB7JnTMPPpra15Xlz854+YiicV86xYf7DpTPvtMTuexNC20VPqp6ASQBGKmTUgWRLXyFJggTiaaW1QgDGK3NROwahBGRismG0Y4fSWiMiDmiIqLY2XpQG0fS9fWGUcOTZo2tU2weLr2zBya330ZRk5uvefDQ3ZuLHac/P8f6P151p4br7anP8pI93yg6aK7+6/RNz41A039ExjdOZ++DNrz1xdJ2avaunrJQSZH6Gqb2n1RBLjJgdaCGukRiJ+yBqlXBs7keZO4455/kfxcJpYXRuq46zvV2zqRMuWpq01ZnlQJOgGWiQQmjg3OGhP36cSDiBLTa3yKh8SRhFaa0ZSziYkVEIti2U69q/Gntu24V7WwA7ZO235Rkxv3nJzPuPqtOzd3V7gVKG708wHzNYjV/xYYstwvyIxWIEQv9pUAqYHwQyly49vG3ZzAWrOh7PEPO00fis5hmddVB8rbC4Bo2KnmoNPAwBOSpUsOXHUbD6jUzSnS2l/znQkhxwpuSF0g/B54wzqa3XadV83Y5PKJ0dIvMcm9vlpqVXXVSTKX2/u+CFWnNRYbWizfijlGHKaL8axI0lVJHAPixFKmCFXi/MZf0rRte+/pt1y26uIy2REKo9I+D/xhkdMRg4HwjISuVIpRNeXvBo4kc7gjCMUEUKlZSggE4joNXvail47jUzqKlJDUkAWgPOWX2q3rroe6NsVpznB4GmYGRAzZ5en7CAKuzR5JwrTVUYEP9JoqsegepzFN09QZBMRFNq2Y7frl/8g2Orpkp7yOkxPy/0qa2OgxxAK+MmKq7G9ZQMI2acySDghVprmU1bzA/4a2Ma5r1TPVpDEgBAnrW2tiqF792RS+sxng+RRmQD7A98xSYd76mK3yrNpskchvhY6PgzMC4eStuxeothaNnB6Vn7vX9f8x/fG2W8+tIbxOipc4uA6ZuTCQsZg9gQKgFPa2RKEy/VRc0xU4IDdz3wBKv/7v6QIx5M+3QO31txY30y+nAt41FNGJL/MS550DmvaLMijT8KstW4OSCCipMwTYMMuuorQEW1GWH1lawl23smfrnhS4m+pUu388bG+eGGP+Rb60ZGPyz2B2DMPPY6A/PQMkqBsixmJWwbdhb5VSef/9IL1WO8N4/sgMrvnGbOoAh3N+eyMCIMq+GdPDFIRJQayRwHKbrKc8VTVViLv+lv0s6AxQzWQPWpEacoumFQk5PnHlW7aQHivaphY4/SXQ3W8Z9vb+kusBssGwtCgLElQJIDwSUAy2J8RK1jMWTd3b18hmFe75v5gwvAOAzavndZGCmNDMG2kGXSXGTTXKRSTFiCogB5m1goRqdVSdCOiOGKqVbxQVVSew4NEZktgahYCEqj1VMIwpqsf8HWrsueIgawcWm4alXeHj/llad8j72TsMkfgCJ4ITgiRw5KsfVuiT20ZUftWSd+4aWXjOb3AkeDSRwogSCHsWnpTWOE3tRY8iLgaFlhKLb7gV4ZKe1zhmkA6wSG8uhsWtjErFuOKBKElfBoPMWAuzAhcpD5Vw5F3MHIjZCS6QeaxqMgn1Cbw+u2LZ+Z6bYuuX7SpOb+Te/cMYaV3z3T8yUAMkglOfg+X4wiOysojF87YXqrR/ObULofzR9UAHNOW4Mmf9CFSbaNaaWYDiOxUiemTBt/xl091X4fdj2ZUmzZWNcrTGUQXoDI/7Imx2r6XDqjmhKVOJQNePuK6gf7Co0ElZnjCEZhlFr6+yMJCAwQRXcxiGqzagb328/Yuvjau8D/aHQ6Cak+lywOweIMy5IXj2t8bkUMGPN8zpxTdXNz6wGZPzAUrgAGHZXPEikNSgr0PLltXONdPbrrBqt9Y4/K59s14qwSAKyvfF7YunL2sUW3+xqO+pZMDkYW+wJpfCDZOmlak7Me5BNAayEYKsk39fWLv9dMuByCyzJpuKTsRZKQMVlDoS+MUgl5aiIhf+H5Muo3GJsR7CZBkQz7Kcx1dnYyxPYDZoiDSRysAxdhjvKZQBHSt7K6RTNogKi5MTbsOH1twc6mTta0s17j6fO2AMC9G7r+7lld3na34+jrKeUNQx0hIB+QA0kkFoTMpCyrpxdfGT/1lfmVrPrFzUvy33IsPTcIpdEyIONlT0kAD9DE+zgMgtJacAacwVoDnzumDamqJPbbUsnDOc9+TkERokjRAZ247cL5ibE4q1QNkXEEaNVQSUkpmYHOJo6Nj20GgBu2LLv8XxiWn02ndF1/SUUImvDsgBOkPRSKIWVAt360YsYMqfC3bjDyW8edO/fx9xd9LcplYJ5blhEo4xNMrFcayfsbLEHfhDxDKWi9IRM7WAdE4CaGay0F07X9asXRpmFOy76BBaLG6QsjEgRVbY49559/1Veq/2IQiVXZNBMatDRsVH2hSYYYMmAb3bL6Csj+S1PWziYy5wlTXvmJ6/JncxkhAEGS6VSyyDiVjDEI930Kf/wts4GdseKOXACdsQ+QsryNM7NYmEryhKNKp5j209YcEEQNCKJjmjj5/Plri4VR04OQv5VNC6FV7LworFLuG0WScpxa28G84CBR93vGnNvyXFpn3Oa6sD0Ot0CYwwigAqa0EMC8QHUXvLq1ZuF8u/p0BFAhKVk/OS6yWGFpYMz/vGnYK6vaH5EQqHR18vT5u4rhcV8t+7DTtoErrUy0IxWSq+Ncj65Nle5OJXmNlFmD57dNLDsTzm4tRJF4NJWg3CtOLiq+k4SnEjano7B80nmPdMdY/48yrsMUQFNsSkI4qyNprI+FVLyA8MvG5zZ1HjTEVGl6RQh/NvkfNpa9zCXIrUhw4rGK0BGkVKrQJ71QEsyXs4mRsY2vUYQB2z7mpf5SJLXU5Pz2gCittCCTUfyXZqHOziGX1dn+m041AvCjxNqSJ0MFyqbUUwh51tYV159oPOB+Kq37E0JXV4N14vkL3iiV7XtyWYtr4qCKCeIsznFLoUonw4u3L7983qbl1522/b1v10dq+zWWRQkYqmq2GafYKFxXBdzKvbqvVPeIBICVtLGbTdkYSf6+YzNKL8NshtsqKF5Fe6aYO5TFGhuXhmQJE6e0PVjo1Z2ZtKAoZMxrAChpZCSEpOPdyKIdb0c969YnHf+Hnq8o/DEDlKkujigzaQvCiC08ruGZ9/aV6h6RAIgIUTU2zgpB89eTDoUegFI5AIbR1dtXPJxuauo0IAeGQE1GS5SrHnVTFDGfMzNtFVNUCfvcKNIgGWM6VyoraQDUQAmAwj+5BEIoiXnxkAM75f0RO5ROqO2Xw4hyLi28QEe1OTbW81Zcb4qXlYzxUIm0RFYw/pwn15Q88Vg2Y3GqDlciWwyV4xyK4r6SVPHSFDgr4w06ZjKVYLynKN/esSL9GlWFD5TwHIEA2k1hUtZ/ZWG/yzbZFkFPALfsqaRV/v6HXbePntO5UA2+ydmbaDwxPPjer6lpoSSTVXzi/X39ervjmIyyYr4mwa14euPT4yLxoAILHQHbFshFuqVx1vwQ5hye9g8qALN85zQ+YcI1nkLxZDLBkZIVL9QqnYG6SG+Z20oIcM7+fQHNQQ6QqkrVe8E4VK3B4xsf7I1U8rsJR1CJzfzbUxT5ZC2hWjChCnsuY4ueAv762IYXfnGwdPfIj0ATaQvQZ6Of6utXPZagihQyqs2PzOkZ7y+aeSPdvnR13WANHlbV2eY3/mZk7/prr6QkiTZqgodxWO2SNj9+8ksLeov4m5osFbmpyDJQX63UBsBAXVPjUkrbAphbxj5l1d1ozkw+jlafmQCQhN6eZyc3zt8VSushKjJSsVGDZq7rR5mEP3dL13V/QeUqyhIHBrblzdya7W7MOYXn7Wj7W9uXz7y3q6slVfUDtHmTOySPnlUq64JtmUIm5QV7akUDnpEq/aiTjs3Knpg1seGJTbTG4Xj+T/AHh0Cxp2/B9etHWonC75Ynk+oUk5lpRNtCYMzqK7rZvz7hvOf+i2J9Q8PSqCo8U1BRm1YLoWrTKRtKZWtlb2nE1SeeN3+ZueFtqtdkDRsXzcyPzJXb+vqCUGkUFXxUraWasJdMCN7vWq3jp7a1ksWR0OEIiR1Kp9gK1uBJJ93iS1V7rVIozd0MXX2FdJsV1mRSxV9u7rrqUor1Vd9B5atxDU9s05h63nGE7ikGZWF5p2dTuzvfX/yNGQSTKecgy5k45afthV7x4xEjSKQq3FN0N25P2TbyIBDLArjwEXpqLE7vuTc4XMLDuRHe8If87LoR0ROFoh9SPR+BStDIbUtAIBOP9ia+dM8pp1zXVx23aeUPjrejleuiMERgPGIMraRjQ9lL3jm2YcFD1Of9jmmJCU2d/pau/NMja+W1u7r9iDK9PYkPpeZMcmZ9pFnimd3uCY9NOq+1+39UAERktqS5DW80P1w/KvxOT68f1/8ooUWtazI2L7qwUankAsbZfyql6M746oQVXOkHku5OGWXKQqDKpoQouvxpHyZ+hyKCWcC8DPHVx1NJeVOpFIWmakjBX8fB0LEA00kL3DJuDWSy9c2NF/9TPt88UJn+7AWgaQw5n3a5ecmMuzOp8n1uKdRKg6SKD0HbhMNFMiGoChQvghr63bByJTgQzui5zKWFcEvsA+DO036Q/J2VrV/31KoH+q494arbM4niA9STrtypIGOKplQCUwoch1l1dVnYvIV/fdyUF9sO5WWJT0UAVapeNGzuar7OtoK5gqmEWwpDZMz4FaTKNvku8wc5d6C8dVBxtCoMkI4Fgiq7/SUFfog7GQrLtlg5VGy+lH7OsvAiGYX1nGFWCAaerxRDtpsxvsjVmVtPbHh+YwVDDNkKEI6AqlJ/581vNtQ4fY8kHfnnXhBBEIB5CYIqZpTcDFyVVa7DDO8G7VEEMcFeUtkVQTujRjhY7FO7g9C+fdzUl5+nvqtWtdn1mTdGFbbsHIcYJhmr3cWSyS0Tzn60cCT7JzriN632vCrDYOuyK/6WoXubY8sTyMx9X0IYKbrtMDdKZBxGRab6b0ZToBNU1HAchH5XewjWi9vcUfc0Tpu/nQRM7wjtD+lRUjgAmA+T8HAH7uNlKbORrn99MnX0sR0XMJCXKiW/gEwek04Qdhx0QRrDQYgkgFtSHih8hwvrVV9mfzpx8j++a+YcdKlRfe+nvb2Z5emBQX/xeke6d4RPkQa/OEVEKXMYrjxNo2pA6K8HJpIUAWXo9krJQyeRXhmF2bfHTf6JOcNmDnonIN9+2F79f520qexQ0jM0kELmfqCs8rMi/KyF0d6eZ3V1O7Cp8qyT8qvBdcc5p2psPTI8P0zDNEzDNEzDNEzDNEwwdPpvUjzHrg1I4UcAAAAASUVORK5CYII=';

      function SettingsIcon({ size = 16 }) {
        // 1.3× the nav's requested edge; the nav's icon box centers it.
        const edge = Math.round(size * 1.3 * 10) / 10;
        return React.createElement('img', {
          src: SETTINGS_ICON,
          width: size,
          height: size,
          alt: '',
          'aria-hidden': 'true',
          style: {
            width: `${edge}px`,
            height: `${edge}px`,
            maxWidth: 'none',
            maxHeight: 'none',
            objectFit: 'contain',
            display: 'block',
          },
        });
      }

      const subscribeFlags = (listener) => onFlags(listener);
      const snapshotFlags = () => flags;
      const useFlags = () => React.useSyncExternalStore(subscribeFlags, snapshotFlags, snapshotFlags);

      const S = {
        wrap: { display: 'flex', flexDirection: 'column', gap: '2px', padding: '2px 2px 20px' },
        intro: {
          fontSize: '12px', lineHeight: '18px', padding: '0 4px 10px',
          color: 'var(--dsh-text-tertiary, #6b7280)',
        },
        row: (depth) => ({
          display: 'flex', alignItems: 'flex-start', gap: '12px',
          padding: '7px 10px', paddingLeft: `${10 + depth * 22}px`, borderRadius: '8px',
        }),
        main: { flex: '1 1 auto', minWidth: 0 },
        title: {
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          fontSize: '13px', lineHeight: '20px', cursor: 'pointer', userSelect: 'none',
          color: 'var(--dsh-text-primary, #111827)',
        },
        caret: (open) => ({
          display: 'inline-block', width: '9px', fontSize: '9px', flex: '0 0 auto',
          color: 'var(--dsh-text-tertiary, #9ca3af)',
          transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .15s ease',
        }),
        hint: {
          marginTop: '5px', padding: '7px 9px', borderRadius: '7px',
          background: 'rgba(15,17,21,.045)', fontSize: '12px', lineHeight: '18px',
          color: 'var(--dsh-text-secondary, #4b5563)',
        },
        divider: { height: '1px', margin: '4px 10px', background: 'rgba(15,17,21,.07)' },
        // 设置选项卡底部气泡：和上面的开关行拉开距离，圆角、浅底、轻阴影。
        notice: {
          marginTop: '18px', padding: '14px 16px 12px', borderRadius: '14px',
          background: 'rgb(240,238,234)', color: 'rgb(15,17,21)',
          border: '1px solid rgba(15,17,21,.10)',
          boxShadow: '0 10px 28px rgba(15,17,21,.10)',
          fontSize: '13px', lineHeight: '22px', letterSpacing: '.2px',
        },
        noticeTitle: {
          fontSize: '12px', fontWeight: 600, letterSpacing: '.1em',
          opacity: .55, marginBottom: '6px',
        },
        noticeLine: { margin: '0 0 4px' },
        noticeFooter: { display: 'flex', justifyContent: 'flex-end', marginTop: '8px' },
        noticeButton: {
          cursor: 'pointer', padding: '5px 14px', borderRadius: '8px',
          border: '1px solid rgba(15,17,21,.22)', background: 'transparent',
          color: 'rgb(15,17,21)', fontSize: '12px', lineHeight: '18px',
        },
      };

      const NOTICE_ACK = 'one-word-gold:notice-ack';

      // sessionStorage：DSH 每次启动确认一次；同一次启动内刷新页面不再弹。
      function noticeAcknowledged() {
        try { return sessionStorage.getItem(NOTICE_ACK) === '1'; } catch { return false; }
      }

      // 用户须知：设置选项卡内部的底部气泡，点「我已知晓」后消失。
      function Notice() {
        const [gone, setGone] = React.useState(noticeAcknowledged);
        if (gone) return null;
        return React.createElement('div', { style: S.notice, role: 'note', 'aria-label': t('notice.title') },
          React.createElement('div', { style: S.noticeTitle }, t('notice.title')),
          [t('notice.line1'), t('notice.line2')].map((line, index) => React.createElement('div', {
            key: index, style: S.noticeLine,
          }, line)),
          React.createElement('div', { style: S.noticeFooter },
            React.createElement('button', {
              type: 'button',
              style: S.noticeButton,
              onClick: () => {
                try { sessionStorage.setItem(NOTICE_ACK, '1'); } catch { /* ignore */ }
                setGone(true);
              },
            }, t('notice.ack'))));
      }

      function FlagRow({ node, depth }) {
        useFlags();
        const [open, setOpen] = React.useState(false);
        const parentKey = parentOfFlag(node.key);
        const parentOff = parentKey !== null && !flagOn(parentKey);
        const checked = flagOn(node.key);
        const label = t(node.titleKey);
        return React.createElement('div', { style: S.row(depth) },
          React.createElement('div', { style: S.main },
            React.createElement('span', {
              style: S.title,
              role: 'button',
              tabIndex: 0,
              title: t('row.expand'),
              onClick: () => setOpen((value) => !value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setOpen((value) => !value);
                }
              },
            },
              React.createElement('span', { style: S.caret(open) }, '▶'),
              label),
            open ? React.createElement('div', { style: S.hint }, t(node.hintKey)) : null),
          Switch
            ? React.createElement(Switch, {
              checked,
              disabled: parentOff,
              label,
              // Flip the *current* flag instead of trusting the value captured
              // when this row last rendered: a stale `checked` would otherwise
              // send the same value twice and leave the switch doing nothing.
              onChange: () => setFlag(node.key, !flagOn(node.key)),
            })
            : React.createElement('input', {
              type: 'checkbox',
              checked,
              disabled: parentOff,
              'aria-label': label,
              onChange: () => setFlag(node.key, !flagOn(node.key)),
            }));
      }

      // 整理工作区：设置里的按钮，点击即执行一次。
      // 把工作区根目录里不是成品的文件收进 归档/<类别>/；目录和隐藏文件不动。
      function OrganizeRow() {
        const [open, setOpen] = React.useState(false);
        const [busy, setBusy] = React.useState(false);
        const [status, setStatus] = React.useState('');
        const run = async () => {
          if (busy) return;
          setBusy(true);
          try {
            const api = window.__oneWordGold;
            const result = api && typeof api.organize === 'function'
              ? await api.organize()
              : { summary: t('organize.notReady') };
            setStatus(result && result.summary ? result.summary : t('organize.title'));
          } catch (error) {
            setStatus(`${t('organize.failed')}: ${error && error.message ? error.message : String(error)}`);
          } finally {
            setBusy(false);
          }
        };
        return React.createElement('div', { style: S.row(0) },
          React.createElement('div', { style: S.main },
            React.createElement('span', {
              style: S.title,
              role: 'button',
              tabIndex: 0,
              title: t('row.expand'),
              onClick: () => setOpen((value) => !value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setOpen((value) => !value);
                }
              },
            },
              React.createElement('span', { style: S.caret(open) }, '▶'),
              t('organize.title')),
            open ? React.createElement('div', { style: S.hint }, t('organize.hint')) : null,
            status ? React.createElement('div', { style: S.hint }, status) : null),
          React.createElement('button', {
            type: 'button',
            style: S.noticeButton,
            disabled: busy,
            onClick: run,
          }, busy ? t('organize.running') : t('organize.button')));
      }

      function Section() {
        useFlags();
        const rows = [];
        for (const node of FLAG_TREE) {
          rows.push(React.createElement(FlagRow, { key: node.key, node, depth: 0 }));
          for (const child of node.children || []) {
            rows.push(React.createElement(FlagRow, { key: child.key, node: child, depth: 1 }));
          }
          rows.push(React.createElement('div', { key: node.key + ':divider', style: S.divider }));
        }
        rows.push(React.createElement(OrganizeRow, { key: 'organize' }));
        rows.push(React.createElement('div', { key: 'organize:divider', style: S.divider }));
        rows.push(React.createElement(Notice, { key: 'notice' }));
        return React.createElement('div', { style: S.wrap },
          React.createElement('div', { style: S.intro }, t('section.intro')),
          rows);
      }

      function apply(ctx) {
        try {
          ctx.slots.inject('settings.section', () => ctx.slots.register({
            name: 'settings.section',
            id: 'one-word-gold',
            order: 40,
            label: t('section.title'),
            locale: NS,
          }, Section));
        } catch (error) {
          console.warn('[one-word-gold] settings section failed', error && error.message);
        }
        // 设置导航图标：registration id 必须等于上面的 section id。
        try {
          ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
            name: 'settings.section.icon',
            id: 'one-word-gold',
            order: 40,
          }, SettingsIcon));
        } catch (error) {
          console.warn('[one-word-gold] settings icon failed', error && error.message);
        }
      }

      return { apply };
    })());

    // ===== 页面控制：Ctrl+Tab 切换会话、PageUp/PageDown 翻页 =====
    part('pageControl', (() => {
      function visibleRows() {
        const nodes = [...document.querySelectorAll(DOM.sessionRow)];
        return nodes.filter((node) => node.getClientRects().length > 0);
      }

      function isCurrentRow(node) {
        if (node.getAttribute('aria-current') === 'page' || node.getAttribute('aria-selected') === 'true') return true;
        return /(^|[\s_-])(active|selected|current)([\s_-]|$)/i.test(String(node.className || ''));
      }

      function stepSession(direction) {
        const rows = visibleRows();
        if (rows.length < 2) return false;
        let index = rows.findIndex(isCurrentRow);
        if (index < 0) index = 0;
        const next = rows[(index + direction + rows.length) % rows.length];
        if (!next) return false;
        const clickable = next.querySelector('button, [role="button"], a') || next;
        clickable.click();
        return true;
      }

      function inEditable(target) {
        if (!target || typeof target.closest !== 'function') return false;
        return Boolean(target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]'));
      }

      function apply(ctx) {
        ctx.effect(() => {
          const onKeyDown = (event) => {
            if (!flagOn('pageControl')) return;
            if (event.defaultPrevented || event.isComposing) return;

            // Ctrl+Tab / Ctrl+Shift+Tab：当前工作区里的下一个 / 上一个会话。
            if (event.key === 'Tab' && event.ctrlKey && !event.altKey && !event.metaKey) {
              if (stepSession(event.shiftKey ? -1 : 1)) {
                event.preventDefault();
                event.stopPropagation();
              }
              return;
            }

            // PageUp / PageDown：翻页（输入框里保持原生行为）。
            if ((event.key === 'PageDown' || event.key === 'PageUp') && !event.ctrlKey && !event.metaKey && !event.altKey) {
              if (inEditable(event.target)) return;
              const scroller = transcriptScroller();
              if (!scroller) return;
              const page = Math.max(120, Math.round(scroller.clientHeight * 0.85));
              const delta = event.key === 'PageDown' ? page : -page;
              event.preventDefault();
              try {
                scroller.scrollBy({ top: delta, behavior: 'smooth' });
              } catch {
                scroller.scrollTop += delta;
              }
            }
          };
          window.addEventListener('keydown', onKeyDown, { capture: true });
          return () => { window.removeEventListener('keydown', onKeyDown, { capture: true }); };
        }, 'page-control: shortcuts');
      }

      return { apply };
    })());

    // ===== 隐藏顶栏编辑选项（只收标题栏「编辑」菜单）=====
    part('hideTopEdit', (() => {
      const HIDDEN_ATTR = 'data-owg-hidden-top-edit';
      // 标题栏菜单里的「编辑」：各语言文案都认。
      const EDIT_LABEL = /^(编辑|編集|编辑菜单|edit|editar|modifier|bearbeiten|изменить|편집|수정)$/i;

      // 标题栏「应用 / 编辑」菜单由 preload 建在 open shadow root 里：
      // div[data-windows-menu] -> shadowRoot -> div[role=menubar] > button[role=menuitem]。
      // document.querySelectorAll 穿不过 shadow root，所以隐藏过的节点必须自己记着，
      // 否则关掉开关时找不到它，「编辑」就再也回不来。
      function captionMenus() {
        const found = [];
        for (const host of document.querySelectorAll('[data-windows-menu]')) {
          const root = host.shadowRoot;
          if (!root) continue;
          for (const node of root.querySelectorAll('button[role="menuitem"]')) found.push(node);
        }
        return found;
      }

      function captionEditButtons() {
        return captionMenus().filter((node) => EDIT_LABEL.test((node.textContent || '').trim()));
      }

      const hidden = new Set();

      function sweep() {
        let hits = 0;
        for (const node of captionEditButtons()) {
          if (node.hasAttribute(HIDDEN_ATTR)) continue;
          node.setAttribute(HIDDEN_ATTR, '');
          node.style.setProperty('display', 'none', 'important');
          hidden.add(node);
          hits += 1;
        }
        return hits;
      }

      function restore() {
        for (const node of hidden) {
          try {
            node.removeAttribute(HIDDEN_ATTR);
            node.style.removeProperty('display');
          } catch { /* the menu host may already be gone */ }
        }
        hidden.clear();
      }

      function apply(ctx) {
        ctx.effect(() => {
          let observer = null;
          let timer = 0;
          const schedule = () => {
            if (timer) return;
            timer = window.setTimeout(() => {
              timer = 0;
              if (flagOn('hideTopEdit')) sweep();
            }, 300);
          };
          const sync = () => {
            if (!flagOn('hideTopEdit')) {
              restore();
              return;
            }
            sweep();
          };
          if (typeof MutationObserver === 'function') {
            observer = new MutationObserver(schedule);
            observer.observe(document.body, { childList: true, subtree: true });
          }
          const off = onFlags(sync);
          sync();
          // The menu host is appended once the shell overlay exists, which can be
          // later than this part runs; a short bounded burst covers that without
          // keeping a timer alive for the whole session.
          const retries = [300, 900, 1800, 3000].map((delay) => window.setTimeout(() => {
            if (flagOn('hideTopEdit')) sweep();
          }, delay));
          return () => {
            off();
            if (timer) window.clearTimeout(timer);
            for (const handle of retries) window.clearTimeout(handle);
            if (observer) observer.disconnect();
            restore();
          };
        }, 'hide-top-edit: caption menu only');
      }

      return { apply };
    })());

    // ===== 右侧滚动条：默认宽度 2 倍 =====
    // 会话区最右侧那根可以上下拖的滚动条按「原始宽度 × 2」加宽。
    // 原始宽度只在第一次量一次并记在元素上：量之前先把自己的样式撤掉，否则
    // 第二次量到的是已经加宽后的宽度，会一路翻倍越滚越大。
    parts.push((() => {
      const STYLE_ID = 'dsh-one-word-gold-scrollbar';
      const MARK = 'data-owg-scrollbar';
      const BASE_ATTR = 'data-owg-scrollbar-base';
      const FACTOR = 2;
      // 覆盖式滚动条量不出宽度时的兜底值（Chromium 经典滚动条约 15px）。
      const FALLBACK = 8;
      // 正常滚动条不会超过这个宽度；量出来更大说明拿到的是整个容器的宽度。
      const MAX_PLAUSIBLE = 40;

      function measure(element) {
        const style = window.getComputedStyle(element);
        const borders = (Number.parseFloat(style.borderLeftWidth) || 0) + (Number.parseFloat(style.borderRightWidth) || 0);
        const width = element.offsetWidth - element.clientWidth - borders;
        return width > 0 ? width : 0;
      }

      // 量「没被我们改过」的原始宽度：先清空自己的样式，强制回流，再量回来。
      function baseWidth(element) {
        if (element.clientWidth <= 0) return 0; // 还没布局，等下一次调度
        const styleElement = document.getElementById(STYLE_ID);
        const saved = styleElement ? styleElement.textContent : null;
        if (styleElement) styleElement.textContent = '';
        void element.offsetWidth;
        const natural = measure(element);
        if (styleElement && saved !== null) styleElement.textContent = saved;
        if (natural > MAX_PLAUSIBLE) return 0; // 量到了容器宽度，不可信
        return natural > 0 ? natural : FALLBACK;
      }

      function installStyle(px) {
        let style = document.getElementById(STYLE_ID);
        if (!style) {
          style = document.createElement('style');
          style.id = STYLE_ID;
          document.head.appendChild(style);
        }
        const radius = Math.max(2, Math.round(px / 2));
        const next = [
          `[${MARK}] { scrollbar-width: auto; }`,
          `[${MARK}]::-webkit-scrollbar { width: ${px}px; height: ${px}px; }`,
          `[${MARK}]::-webkit-scrollbar-thumb { border-radius: ${radius}px; }`,
        ].join('\n');
        if (style.textContent !== next) style.textContent = next;
      }

      // 自检：样式装上后重新量一遍。量不到目标宽度，说明 ::-webkit-scrollbar 根本
      // 没生效（覆盖式滚动条会彻底忽略这个伪元素，或者样式被 scrollbar-width /
      // scrollbar-color 顶掉）。每页只报一次，附上现场数据，方便定位是哪一种。
      let verified = false;
      function verify(element, target) {
        if (verified) return;
        verified = true;
        const actual = measure(element);
        const style = window.getComputedStyle(element);
        const styleElement = document.getElementById(STYLE_ID);
        const payload = {
          ok: actual >= target - 1,
          scrollable: element.scrollHeight > element.clientHeight + 4,
          target,
          actual,
          natural: Number.parseFloat(element.getAttribute(BASE_ATTR) || '') || 0,
          offsetW: element.offsetWidth,
          clientW: element.clientWidth,
          scrollH: element.scrollHeight,
          clientH: element.clientHeight,
          overflowY: style.overflowY,
          scrollbarWidth: style.scrollbarWidth || '',
          scrollbarColor: style.scrollbarColor || '',
          tag: element.tagName,
          cls: String(element.className || '').slice(0, 48),
          hasAttr: element.hasAttribute('data-conversation-scroll'),
          css: styleElement ? styleElement.textContent.slice(0, 160) : '(no style element)',
        };
        try {
          if (!payload.ok) {
            fetch(`/one-word-gold/client-error?where=scrollbar-probe&message=${encodeURIComponent(JSON.stringify(payload))}`).catch(() => {});
          }
        } catch { /* diagnostics must never throw */ }
      }

      function applyWidth() {
        const element = transcriptScroller({ scrollable: false });
        if (!element) return;
        if (!element.hasAttribute(MARK)) element.setAttribute(MARK, '');
        let base = Number.parseFloat(element.getAttribute(BASE_ATTR) || '');
        if (!Number.isFinite(base) || base <= 0) {
          base = baseWidth(element);
          if (base <= 0) return; // 量不到就等下一次调度，不写任何样式
          element.setAttribute(BASE_ATTR, String(base));
        }
        const target = Math.max(1, Math.round(base * FACTOR));
        installStyle(target);
        verify(element, target);
      }

      function apply(ctx) {
        let timer = 0;
        let observer = null;
        let watchedParent = null;

        // 只盯滚动容器的父节点、且只看直接子节点：会话切换会把滚动容器整个换掉，
        // 这一步能立刻发现；而流式输出是在容器内部追加节点，不会惊动这个观察器。
        // 之前这里监听的是 document.body 的整棵子树，每个 token 都会唤醒回调。
        function watchParent() {
          const element = document.querySelector(`[${MARK}]`) || transcriptScroller({ scrollable: false });
          if (!element) return;
          const parent = element.parentElement;
          if (!parent || parent === document.body) return;
          if (watchedParent === parent && observer) return;
          if (observer) observer.disconnect();
          watchedParent = parent;
          if (typeof MutationObserver !== 'function') return;
          observer = new MutationObserver(schedule);
          observer.observe(parent, { childList: true });
        }

        const schedule = () => {
          if (timer) return;
          timer = window.setTimeout(() => {
            timer = 0;
            applyWidth();
            watchParent();
          }, 150);
        };

        ctx.effect(() => {
          applyWidth();
          watchParent();
          // 第一帧常常还没布局，补几次；会话还没渲染出来时也有机会补上。
          const retries = [80, 400, 1200].map((delay) => window.setTimeout(() => {
            applyWidth();
            watchParent();
          }, 150));

          // 保活。启动那几次补装如果全部落在「容器还没有布局」的时刻（窗口最小化、
          // 会话还在加载、切回旧会话），applyWidth 会直接返回、什么都不写；而观察器
          // 只盯父节点的直接子节点，流式输出惊动不了它，于是这一次错过就再也补不上，
          // 用户看到的就是「滚动条又变回细的」。这里每 1.5 秒做一次极廉价的补装：
          // 只有标记或样式丢了才真正重算，正常情况只是两次 querySelector。
          const keepAlive = window.setInterval(() => {
            const element = transcriptScroller({ scrollable: false });
            if (!element) return;
            if (!element.hasAttribute(MARK) || !document.getElementById(STYLE_ID)) applyWidth();
          }, 1500);

          const onVisible = () => { if (!document.hidden) schedule(); };
          document.addEventListener('visibilitychange', onVisible);
          window.addEventListener('resize', schedule);
          return () => {
            window.removeEventListener('resize', schedule);
            document.removeEventListener('visibilitychange', onVisible);
            window.clearInterval(keepAlive);
            for (const handle of retries) window.clearTimeout(handle);
            if (timer) window.clearTimeout(timer);
            if (observer) observer.disconnect();
            watchedParent = null;
            const marked = document.querySelector(`[${MARK}]`);
            if (marked) {
              marked.removeAttribute(MARK);
              marked.removeAttribute(BASE_ATTR);
            }
            const style = document.getElementById(STYLE_ID);
            if (style) style.remove();
          };
        }, 'one-word-gold: wider scrollbar');
      }

      return { apply };
    })());

    // ===== 顶部标签栏：设置按钮 =====
    // 与「更多操作」并排，点击打开 DSH 设置面板（走和快捷键同一条路径）。
    parts.push((() => {
      const React = require('react');
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
      const { Button, Tooltip, IconSettingsOutlineRegular } = primitives;
      const h = React.createElement;

      function SettingsButton() {
        return h(Tooltip, { label: '设置', side: 'bottom', align: 'end', portal: true },
          h(Button, {
            size: 'sm',
            icon: h(IconSettingsOutlineRegular, { size: 15 }),
            'aria-label': '设置',
            'data-owg-settings-button': '',
            style: { color: 'var(--dsw-alias-label-secondary)', width: 28, padding: 0, flex: 'none' },
            onPointerDown: (event) => { event.stopPropagation(); },
            onClick: (event) => { event.stopPropagation(); openSettingsPanel(); },
          }));
      }

      function apply(ctx) {
        try {
          ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
            name: 'conversation.session.header.utilities',
            id: 'one-word-gold-settings',
            order: 110,
          }, SettingsButton));
        } catch (error) {
          console.warn('[one-word-gold] settings button failed', error && error.message);
        }
      }

      return { apply };
    })());

    return {
      inject: ['slots'],
      apply(ctx) {
        const mounted = new Map();

        // 0.3.4 removed the composer cost chip; drop one left behind by an
        // older instance on hot reload, so the removal is visible immediately.
        try {
          for (const stale of document.querySelectorAll('[data-owg-turn-cost]')) stale.remove();
        } catch { /* ignore */ }

        const report = (where, error) => {
          // One broken section must not take the whole plugin, or the app,
          // down: log it and keep the remaining sections alive.
          console.warn(`[one-word-gold] ${where} failed:`, error);
          try {
            const message = error instanceof Error ? (error.stack || error.message) : String(error);
            fetch('/one-word-gold/client-error?where=' + encodeURIComponent(where) + '&message=' + encodeURIComponent(message)).catch(() => {});
          } catch { /* ignore */ }
        };

        // 开关控制的部分：每个模块跑在自己的 fiber 里，关掉就整块卸载。
        // 同一个键可以带多个模块（如「删除会话」同时管回收站和右键删除）。
        const mount = (key) => {
          if (mounted.has(key)) return;
          const modules = parts.filter((entry) => entry.key === key);
          if (!modules.length) return;
          const fibers = [];
          for (const module of modules) {
            try {
              if (typeof ctx.plugin === 'function') {
                fibers.push(ctx.plugin(module));
              } else {
                // 兜底：宿主没有子 fiber 能力时直接挂载，开关仍能记住，重启后生效。
                module.apply(ctx);
                fibers.push({ dispose: () => {} });
              }
            } catch (error) {
              report(`mount ${key}`, error);
            }
          }
          mounted.set(key, fibers);
        };

        const unmount = (key) => {
          const fibers = mounted.get(key);
          if (!fibers) return;
          mounted.delete(key);
          for (const fiber of fibers) {
            try {
              fiber.dispose();
            } catch (error) {
              report(`unmount ${key}`, error);
            }
          }
        };

        // 不受开关控制的常驻部分。
        for (const module of parts) {
          if (module.key) continue;
          try {
            module.apply(ctx);
          } catch (error) {
            report('section-apply', error);
          }
        }

        const sync = () => {
          for (const module of parts) {
            if (!module.key) continue;
            if (flagOn(module.key)) mount(module.key);
            else unmount(module.key);
          }
        };

        sync();
        const offFlags = onFlags(sync);
        // DOM 契约自检：等界面渲染出来再比一次，缺项会写进 client-error.log，
        // 这样 DSH 升级改了类名时是「有记录」而不是「功能悄悄没了」。
        const contractTimer = window.setTimeout(() => {
          try { checkDomContract(); } catch { /* diagnostics must never throw */ }
        }, 4000);
        ctx.effect(() => () => {
          window.clearTimeout(contractTimer);
          offFlags();
          for (const key of [...mounted.keys()]) unmount(key);
        }, 'one-word-gold: flag supervisor');
      },
    };
  },
});
