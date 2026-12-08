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

