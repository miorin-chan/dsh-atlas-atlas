import type { Leaf } from '../lib/requests.js'
import type { Language } from './labels.js'

// Offline copy of each independent package’s locale metadata, including uninstalled members.
export const MEMBER_CATALOG: Record<Leaf, Record<'title' | 'description', Record<Language, string>>> = {
  "acp": {
    "title": {
      "en": "ACP agent profiles",
      "zh": "ACP 外部 agent",
      "ja": "ACP エージェントプロファイル",
      "de": "ACP-Agent-Profile",
      "es": "Perfiles de agentes ACP",
      "fr": "Profils d'agents ACP",
      "pt": "Perfis de agentes ACP",
      "ru": "Профили ACP-агентов"
    },
    "description": {
      "en": "Delegates tasks and runs multi-turn interactive ACP sessions with external agents, choosing profile, model, and reasoning effort.",
      "zh": "向外部 ACP agent 委派任务并在主界面进行多轮交互对话，支持按 profile 选择模型、推理档位与上下文恢复。",
      "ja": "外部 ACP エージェントへのタスク委任とメイン画面での対話型マルチターン ACP セッションを提供します。",
      "de": "Delegiert Aufgaben und ermöglicht interaktive ACP-Mehrrundensitzungen mit externen Agenten inklusive Profil-, Modell- und Denkstufenwahl.",
      "es": "Delega tareas y ofrece sesiones ACP interactivas multiturno con agentes externos eligiendo perfil, modelo y nivel de razonamiento.",
      "fr": "Délègue des tâches et propose des sessions ACP interactives multi-tours avec des agents externes (profil, modèle, effort de raisonnement).",
      "pt": "Delega tarefas e oferece sessões ACP interativas em múltiplos turnos com agentes externos, escolhendo perfil, modelo e nível de raciocínio.",
      "ru": "Делегирует задачи и предоставляет интерактивные многошаговые ACP-сеансы с внешними агентами с выбором профиля, модели и уровня рассуждений."
    }
  },
  "byo": {
    "title": {
      "en": "BYO service hosts",
      "zh": "自定义服务宿主",
      "ja": "カスタムサービスホスト",
      "de": "Eigene Dienst-Hosts",
      "es": "Hosts de servicios propios",
      "fr": "Hôtes de services personnalisés",
      "pt": "Hosts de serviços próprios",
      "ru": "Свои хосты сервисов"
    },
    "description": {
      "en": "Delegates dev servers and long-running services to your own terminal or process host while keeping short jobs inside DSH.",
      "zh": "将开发服务器等常驻服务托管到你自己的终端或进程管理器，短期任务继续留在 DSH 内执行。",
      "ja": "開発サーバーなどの常駐サービスを任意の端末やプロセスマネージャーに委譲し、短期タスクは DSH 内に保ちます。",
      "de": "Übergibt Dev-Server und langlebige Dienste an eigene Terminal- oder Prozess-Hosts, während kurze Aufgaben in DSH bleiben.",
      "es": "Delega servidores de desarrollo y servicios persistentes en tu propio terminal o gestor de procesos sin sacar las tareas cortas de DSH.",
      "fr": "Délègue les serveurs de développement et services persistants à votre terminal ou gestionnaire de processus tout en gardant les tâches courtes dans DSH.",
      "pt": "Delega servidores de desenvolvimento e serviços contínuos ao seu próprio terminal ou gerenciador de processos, mantendo tarefas curtas no DSH.",
      "ru": "Передаёт серверы разработки и фоновые сервисы вашему терминалу или менеджеру процессов, оставляя короткие задачи внутри DSH."
    }
  },
  "collapsed": {
    "title": {
      "en": "Subtle sidebar",
      "zh": "低调侧边栏",
      "ja": "控えめなサイドバー",
      "de": "Dezente Seitenleiste",
      "es": "Barra lateral discreta",
      "fr": "Barre latérale discrète",
      "pt": "Barra lateral discreta",
      "ru": "Ненавязчивая боковая панель"
    },
    "description": {
      "en": "Collapses the left sidebar on startup.",
      "zh": "启动时收起左侧栏。",
      "ja": "起動時に左サイドバーを折りたたみます。",
      "de": "Klappt die linke Seitenleiste beim Start ein.",
      "es": "Contrae la barra lateral izquierda al iniciar.",
      "fr": "Replie la barre latérale gauche au démarrage.",
      "pt": "Recolhe a barra lateral esquerda ao iniciar.",
      "ru": "Сворачивает левую боковую панель при запуске."
    }
  },
  "quick": {
    "title": {
      "en": "Workspace Switcher",
      "zh": "工作区切换",
      "ja": "ワークスペース切り替え",
      "de": "Arbeitsbereichswechsel",
      "es": "Selector de espacios de trabajo",
      "fr": "Sélecteur d’espaces de travail",
      "pt": "Seletor de áreas de trabalho",
      "ru": "Переключатель рабочих пространств"
    },
    "description": {
      "en": "Search and open sessions, browse the workspace tree, or choose a workspace for a new session.",
      "zh": "用快捷键检索和打开会话、浏览工作区树，或为新会话选择工作区。",
      "ja": "セッションの検索と切り替え、ワークスペースツリーの閲覧、新規セッションのワークスペース選択ができます。",
      "de": "Sitzungen suchen und öffnen, den Arbeitsbereichsbaum durchsuchen oder einen Arbeitsbereich für eine neue Sitzung auswählen.",
      "es": "Busca y abre sesiones, explora el árbol de espacios de trabajo o elige un espacio para una nueva sesión.",
      "fr": "Recherchez et ouvrez des sessions, parcourez l’arborescence des espaces de travail ou choisissez un espace pour une nouvelle session.",
      "pt": "Pesquise e abra sessões, navegue pela árvore de áreas de trabalho ou escolha uma área para uma nova sessão.",
      "ru": "Ищите и открывайте сеансы, просматривайте дерево рабочих пространств или выбирайте пространство для нового сеанса."
    }
  },
  "history": {
    "title": {
      "en": "Session title history",
      "zh": "会话标题历史",
      "ja": "セッションのタイトル履歴",
      "de": "Sitzungstitelverlauf",
      "es": "Historial de títulos de sesión",
      "fr": "Historique des titres de session",
      "pt": "Histórico de títulos da sessão",
      "ru": "История заголовков сессии"
    },
    "description": {
      "en": "See when each session title was generated or edited, and reuse a past title in one click.",
      "zh": "查看会话标题何时修改、由谁生成，并把过去的标题一键设回当前标题。",
      "ja": "セッションタイトルがいつ生成・編集されたかを確認し、過去のタイトルをワンクリックで再設定できます。",
      "de": "Zeigt, wann jeder Sitzungstitel erstellt oder geändert wurde, und wendet einen früheren Titel mit einem Klick wieder an.",
      "es": "Consulta cuándo se generó o editó cada título de sesión y reutiliza un título anterior con un clic.",
      "fr": "Voyez quand chaque titre de session a été généré ou modifié, et réappliquez un ancien titre en un clic.",
      "pt": "Veja quando cada título de sessão foi gerado ou editado e reutilize um título anterior com um clique.",
      "ru": "Смотрите, когда создавался или менялся заголовок сессии, и возвращайте прошлый заголовок одним кликом."
    }
  },
  "counts": {
    "title": {
      "en": "Collapsed sidebar status",
      "zh": "合起侧栏会话状态",
      "ja": "折りたたみ時のセッション状態",
      "de": "Status bei eingeklappter Seitenleiste",
      "es": "Estado con barra lateral plegada",
      "fr": "État de la barre latérale repliée",
      "pt": "Status na barra lateral recolhida",
      "ru": "Статус при свёрнутой боковой панели"
    },
    "description": {
      "en": "Show running, waiting, completed, and pinned session counts beside the collapsed sidebar controls, with a quick-jump popover.",
      "zh": "左侧栏合上时，在展开按钮旁显示运行中、待处理、已完成和置顶会话的计数，支持自定义排序与快速跳转。",
      "ja": "左サイドバーを折りたたんだ際、展開ボタンの横に実行中・確認待ち・完了・ピン留めセッションの数を表示し、並び替えやクイックジャンプができます。",
      "de": "Zeigt bei eingeklappter Seitenleiste neben dem Einblende-Button die Anzahl laufender, wartender, abgeschlossener und angehefteter Sitzungen samt Sortierung.",
      "es": "Muestra junto al botón de expandir los contadores de sesiones en ejecución, en espera, completadas y fijadas, con orden configurable.",
      "fr": "Affiche à côté du bouton d'ouverture les compteurs des sessions en cours, en attente, terminées et épinglées, avec ordre personnalisable.",
      "pt": "Exibe ao lado do botão de expandir a contagem de sessões em execução, aguardando, concluídas e fixadas, com ordem personalizável.",
      "ru": "Показывает рядом с кнопкой раскрытия счётчики выполняющихся, ожидающих, завершённых и закреплённых сеансов с настройкой порядка."
    }
  },
  "jobs": {
    "title": {
      "en": "Background jobs sidebar",
      "zh": "后台任务侧栏",
      "ja": "バックグラウンドタスクのサイドバー",
      "de": "Hintergrundaufgaben in der Seitenleiste",
      "es": "Tareas en segundo plano en la barra lateral",
      "fr": "Tâches en arrière-plan dans la barre latérale",
      "pt": "Tarefas em segundo plano na barra lateral",
      "ru": "Фоновые задачи в боковой панели"
    },
    "description": {
      "en": "Streams active background jobs from every session and shared jobs into Activity hub in the left sidebar.",
      "zh": "汇总所有会话及共享任务中仍在运行的后台任务，实时推送到侧栏「中控台」。",
      "ja": "全セッションおよび共有タスクで実行中のバックグラウンドタスクをサイドバーのアクティビティハブへ集約します。",
      "de": "Überträgt aktive Hintergrundaufgaben aus allen Sitzungen und geteilte Aufgaben in die Aktivitätszentrale der Seitenleiste.",
      "es": "Envía las tareas activas de todas las sesiones y las tareas compartidas al Centro de actividad en la barra lateral.",
      "fr": "Transmet les tâches actives de toutes les sessions ainsi que les tâches partagées au Centre d’activité de la barre latérale.",
      "pt": "Envia tarefas em segundo plano ativas de todas as sessões e tarefas compartilhadas para a Central de atividades na barra lateral.",
      "ru": "Передаёт активные фоновые и общие задачи из всех сеансов в Центр активности на боковой панели."
    }
  },
  "views": {
    "title": {
      "en": "Three sidebar list modes",
      "zh": "会话列表视图",
      "ja": "サイドバー一覧の3つの表示モード",
      "de": "Drei Ansichten für die Seitenleistenliste",
      "es": "Tres modos para la lista lateral",
      "fr": "Trois modes pour la liste latérale",
      "pt": "Três modos para a lista lateral",
      "ru": "Три режима списка в боковой панели"
    },
    "description": {
      "en": "Select the Workspaces or Sessions heading or its arrow to cycle through All → Collapsed → Needs attention. Needs attention shows pinned sessions and sessions with ongoing work (including subagents), pending approvals, plan reviews or questions, or unread completions. When Session draft is enabled, it also keeps conversations with unsent drafts.",
      "zh": "点击左侧栏的「工作区」或「会话」标题，在「全部」「收起」「需关注」之间切换，也可以选择默认视图。",
      "ja": "サイドバーのワークスペースまたはセッションの見出し、またはその横にある矢印をクリックすると、すべて表示 → 折りたたみ → 要確認の順に切り替わります。要確認では、ピン留め済み、実行中（サブエージェントを含む）、承認・プランレビュー・回答待ち、完了後に未読のセッションを表示します。セッションの下書きを有効にすると、未送信の下書きがあるセッションも表示します。",
      "de": "Klicke in der Seitenleiste auf die Überschrift Arbeitsbereiche oder Sitzungen oder den Pfeil daneben, um zwischen Alle → Eingeklappt → Handlungsbedarf zu wechseln. Die letzte Ansicht zeigt angeheftete und laufende Sitzungen (einschließlich laufender Subagenten), Sitzungen mit ausstehender Genehmigung, Planprüfung oder Antwort sowie abgeschlossene, ungelesene Sitzungen. Wenn Sitzungsentwurf aktiviert ist, bleiben auch Unterhaltungen mit ungesendeten Entwürfen sichtbar.",
      "es": "Haz clic en el encabezado de espacios de trabajo o sesiones, o en su flecha, para alternar entre Todas → Contraída → Requieren atención. El último modo muestra las sesiones fijadas, en curso (incluidos los subagentes), pendientes de aprobación, revisión del plan o respuesta, y las finalizadas que aún no has leído. Si Borrador de sesión está activado, también se muestran las conversaciones con borradores sin enviar.",
      "fr": "Cliquez sur le titre des espaces de travail ou des sessions, ou sur sa flèche, pour passer d’un mode à l’autre dans l’ordre Toutes → Repliée → À suivre. Le dernier mode affiche les sessions épinglées, en cours (y compris via des sous-agents), en attente d’approbation, de relecture du plan ou d’une réponse, ainsi que les sessions terminées et non lues. Si Brouillon de session est activé, les conversations avec un brouillon non envoyé restent visibles.",
      "pt": "Clique no título de espaços de trabalho ou sessões ou na seta ao lado para alternar entre Todas → Recolhida → Exigem atenção. O último modo mostra as sessões fixadas, em andamento (incluindo subagentes), à espera de aprovação, revisão do plano ou resposta, e as concluídas que você ainda não leu. Com Rascunho de sessão ativado, conversas com rascunhos não enviados também ficam visíveis.",
      "ru": "Нажимайте заголовок рабочих областей или сеансов либо стрелку рядом с ним, чтобы переключать режимы по кругу: Все → Список свёрнут → Требуют внимания. Последний режим показывает закреплённые и выполняющиеся сеансы (в том числе с активными субагентами), сеансы, ожидающие разрешения, проверки плана или ответа, а также завершённые непрочитанные сеансы. Если включён «Черновик сеанса», в списке также остаются диалоги с неотправленными черновиками."
    }
  },
  "drafts": {
    "title": {
      "en": "Session draft",
      "zh": "会话草稿",
      "ja": "セッションの下書き",
      "de": "Sitzungsentwurf",
      "es": "Borrador de sesión",
      "fr": "Brouillon de session",
      "pt": "Rascunho de sessão",
      "ru": "Черновик сеанса"
    },
    "description": {
      "en": "Shows a pencil beside idle conversations with an unsent draft.",
      "zh": "在有未发送草稿的空闲会话左侧显示铅笔。",
      "ja": "未送信の下書きがある待機中の会話に鉛筆を表示します。",
      "de": "Zeigt bei inaktiven Unterhaltungen mit einem ungesendeten Entwurf einen Stift an.",
      "es": "Muestra un lápiz junto a las conversaciones inactivas con un borrador sin enviar.",
      "fr": "Affiche un crayon à côté des conversations inactives qui contiennent un brouillon non envoyé.",
      "pt": "Mostra um lápis ao lado de conversas inativas com um rascunho não enviado.",
      "ru": "Показывает карандаш рядом с неактивными диалогами с неотправленным черновиком."
    }
  },
  "workspaceLabel": {
    "title": {
      "en": "Session workspace subtitle",
      "zh": "会话工作区副标题",
      "ja": "セッションのワークスペース名",
      "de": "Arbeitsbereich als Sitzungsuntertitel",
      "es": "Espacio de trabajo bajo el título de la sesión",
      "fr": "Espace de travail sous le titre de la session",
      "pt": "Espaço de trabalho sob o título da sessão",
      "ru": "Рабочая область под заголовком сеанса"
    },
    "description": {
      "en": "Choose View options → Group by → In one list to see the workspace and time below each session title. Hover for the full workspace name. Turn off to return to one line.",
      "zh": "在侧栏的「视图选项 → 分组方式」中选择「单列表」，即可在会话标题下查看工作区和时间。悬停可看工作区全名，停用后恢复单行。",
      "ja": "サイドバーの表示オプションでセッションを 1 つのリストにまとめると、タイトルの下にワークスペース名と時刻が表示されます。ホバーで名前全体を確認でき、無効にすると 1 行表示に戻ります。",
      "de": "Wähle in der Seitenleiste eine gemeinsame Liste, um Arbeitsbereich und Zeit unter jedem Sitzungstitel zu sehen. Mit der Maus siehst du den ganzen Namen. Nach dem Deaktivieren ist jede Sitzung wieder einzeilig.",
      "es": "Agrupa las sesiones en una sola lista en la barra lateral para ver el espacio de trabajo y la hora bajo cada título. Pasa el cursor para ver el nombre completo. Al desactivar el complemento, cada sesión vuelve a ocupar una línea.",
      "fr": "Regroupez les sessions dans une seule liste dans la barre latérale pour afficher l’espace de travail et l’heure sous chaque titre. Survolez la session pour lire le nom complet. Désactivez le plugin pour revenir à une ligne.",
      "pt": "Agrupe as sessões em uma única lista na barra lateral para ver o espaço de trabalho e a hora sob cada título. Passe o cursor para ver o nome completo. Desative o plugin para voltar a uma linha.",
      "ru": "Выберите единый список сеансов на боковой панели, чтобы видеть рабочую область и время под каждым заголовком. Наведите указатель, чтобы увидеть полное название. Отключите плагин для возврата к одной строке."
    }
  },
  "watched": {
    "title": {
      "en": "Watched sessions",
      "zh": "常驻会话",
      "ja": "ウォッチ中のセッション",
      "de": "Beobachtete Sitzungen",
      "es": "Sesiones vigiladas",
      "fr": "Sessions suivies",
      "pt": "Sessões acompanhadas",
      "ru": "Отслеживаемые сеансы"
    },
    "description": {
      "en": "Keep chosen sessions at the top of the sidebar. Collapse them or show only those needing attention.",
      "zh": "把常用会话拖到侧栏顶部常驻，可以收起，也可以只看需关注的。",
      "ja": "選んだセッションをサイドバーの最上部に置きます。折りたたんだり、要確認のものだけを表示したりできます。",
      "de": "Hält ausgewählte Sitzungen oben in der Seitenleiste. Einklappbar oder auf Sitzungen mit Handlungsbedarf filterbar.",
      "es": "Mantén las sesiones elegidas arriba en la barra lateral. Contráelas o muestra solo las que requieren atención.",
      "fr": "Garde les sessions choisies en haut de la barre latérale, repliables ou filtrées sur celles qui demandent votre attention.",
      "pt": "Mantenha as sessões escolhidas no topo da barra lateral. Recolha-as ou mostre só as que exigem atenção.",
      "ru": "Держит выбранные сеансы вверху боковой панели. Их можно свернуть или показать только требующие внимания."
    }
  },
  "activity": {
    "title": {
      "en": "Activity hub",
      "zh": "侧栏中控台",
      "ja": "アクティビティハブ",
      "de": "Aktivitätszentrale",
      "es": "Centro de actividad",
      "fr": "Centre d’activité",
      "pt": "Central de atividades",
      "ru": "Центр активности"
    },
    "description": {
      "en": "Unifies cross-session approvals, background jobs, and registered activity sources into one flat sidebar hub with auto-hide and adaptive height.",
      "zh": "在侧栏底部统一平铺展示待审批、后台任务及其他已注册来源的实时动态，支持无内容自动隐藏、高度自适应与收起态汇总入口。",
      "ja": "承認待ち・バックグラウンドジョブ・各プラグインが登録する進行中アクティビティをサイドバー下部にフラット集約し、空時の自動非表示や高さ調整に対応します。",
      "de": "Bündelt Freigaben, Hintergrundjobs und registrierte Quellen in einer flachen Seitenleisten-Zentrale mit automatischem Ausblenden und adaptiver Höhe.",
      "es": "Reúne aprobaciones, tareas en segundo plano y fuentes registradas en un único centro lateral plano con ocultación automática y altura adaptable.",
      "fr": "Rassemble approbations, tâches en arrière-plan et sources enregistrées dans un centre latéral plat avec masquage automatique et hauteur adaptative.",
      "pt": "Reúne aprovações, tarefas em segundo plano e fontes registradas em uma central lateral única com ocultação automática e altura adaptativa.",
      "ru": "Объединяет одобрения, фоновые задачи и подключённые источники в единой плоской панели бокового меню с автоскрытием и адаптивной высотой."
    }
  },
  "approvals": {
    "title": {
      "en": "Approval inbox",
      "zh": "侧栏待审批",
      "ja": "サイドバーの承認待ちリスト",
      "de": "Freigaben in der Seitenleiste",
      "es": "Bandeja de aprobaciones",
      "fr": "Demandes d’approbation",
      "pt": "Caixa de aprovações",
      "ru": "Запросы на одобрение"
    },
    "description": {
      "en": "Review tool requests across sessions in Activity hub and choose Reject or Allow once.",
      "zh": "在侧栏「中控台」查看各会话的工具审批请求，原地拒绝或允许一次。",
      "ja": "アクティビティハブで各セッションのツールの承認依頼を確認し、その場で拒否または 1 回だけ許可できます。",
      "de": "Tool-Anfragen aus allen Sitzungen in der Aktivitätszentrale prüfen und direkt ablehnen oder einmal zulassen.",
      "es": "Revisa las solicitudes de herramientas de todas las sesiones en el Centro de actividad y recházalas o permítelas una vez.",
      "fr": "Dans le Centre d’activité, examinez les demandes d’utilisation des outils de chaque session et refusez-les ou autorisez-les une fois.",
      "pt": "Analise solicitações de ferramentas de todas as sessões na Central de atividades e escolha Rejeitar ou Permitir uma vez.",
      "ru": "В Центре активности можно отклонить или разово одобрить запрос на использование инструмента из любого сеанса."
    }
  },
  "questions": {
    "title": {
      "en": "Question inbox",
      "zh": "侧栏待答复",
      "ja": "回答待ち",
      "de": "Offene Fragen",
      "es": "Preguntas pendientes",
      "fr": "Questions en attente",
      "pt": "Perguntas pendentes",
      "ru": "Вопросы без ответа"
    },
    "description": {
      "en": "Answer questions from Activity hub or the prompt below the message editor. Reopen a question to resume your draft. Plan reviews open in the original session.",
      "zh": "点击中控台的「提问」或消息编辑器下方的提示即可回答，收起后可继续填写。点击「计划审阅」回到来源会话。",
      "ja": "アクティビティハブの「質問」またはメッセージ入力欄の下の通知から回答できます。折りたたんでも、開き直すと下書きから再開できます。「計画の確認」は元のセッションで開きます。",
      "de": "Beantworte Fragen über die Aktivitätszentrale oder den Hinweis unter dem Nachrichtenfeld. Öffne die Frage erneut, um den Entwurf fortzusetzen. Pläne prüfst du in der ursprünglichen Sitzung.",
      "es": "Responde desde el Centro de actividad o el aviso bajo el editor de mensajes. Vuelve a abrir la pregunta para retomar el borrador. Los planes se revisan en la sesión de origen.",
      "fr": "Répondez depuis le Centre d’activité ou l’avis sous la zone de message. Rouvrez la question pour reprendre votre brouillon. Les plans s’ouvrent dans la session d’origine.",
      "pt": "Responda pela Central de atividades ou pelo aviso abaixo do campo de mensagem. Reabra a pergunta para retomar o rascunho. Os planos são revisados na sessão de origem.",
      "ru": "Отвечайте на вопросы из Центра активности или через уведомление под полем сообщения. Снова откройте вопрос, чтобы продолжить с черновика. Планы открываются в исходном сеансе."
    }
  },
  "whale": {
    "title": {
      "en": "Whale post",
      "zh": "浮鲸传信",
      "ja": "クジラ便り",
      "de": "Walpost",
      "es": "Correo ballena",
      "fr": "Courrier baleine",
      "pt": "Correio baleia",
      "ru": "Китовая почта"
    },
    "description": {
      "en": "Surfaces pending approvals and questions from the Activity Hub as breaching whales over the workspace.",
      "zh": "把中控台里待审批、待回答等跨会话请求化作破水而出的蓝色大肥鱼，轻点即可原位处理。",
      "ja": "アクティビティハブの承認待ちや質問を水面から顔を出すクジラとして表示し、クリックでその場で対応します。",
      "de": "Zeigt offene Freigaben und Fragen aus der Aktivitätszentrale als auftauchende Wale an und öffnet sie per Klick direkt vor Ort.",
      "es": "Muestra las aprobaciones y preguntas pendientes del centro de actividad como ballenas que emergen para responder al instante.",
      "fr": "Fait émerger les approbations et questions en attente du centre d'activité sous forme de baleines cliquables sur place.",
      "pt": "Exibe aprovações e perguntas pendentes da central de atividades como baleias que emergem para responder no local.",
      "ru": "Показывает ожидающие подтверждения и вопросы из центра активности в виде всплывающих китов для ответа на месте."
    }
  },
  "nextActions": {
    "title": {
      "en": "Suggested next actions",
      "zh": "下一步建议",
      "ja": "次のアクション候補",
      "de": "Vorgeschlagene nächste Schritte",
      "es": "Próximos pasos sugeridos",
      "fr": "Prochaines actions suggérées",
      "pt": "Próximas ações sugeridas",
      "ru": "Предлагаемые следующие действия"
    },
    "description": {
      "en": "Shows 1–3 clickable next actions under replies, with one or two sentences of context. Clicking one fills the input; nothing is sent automatically.",
      "zh": "在回复下方显示一两句上下文和 1–3 条可点击的下一步建议；点击只会填入输入框，不会自动发送。",
      "ja": "返信の下に 1〜3 個のクリックできる次のアクションを、1〜2 文の文脈とともに表示します。クリックすると入力欄に反映されるだけで、自動送信はしません。",
      "de": "Zeigt 1–3 anklickbare nächste Schritte unter Antworten, mit ein bis zwei Sätzen Kontext. Ein Klick füllt nur das Eingabefeld; es wird nie automatisch gesendet.",
      "es": "Muestra de 1 a 3 próximos pasos en los que se puede hacer clic bajo las respuestas, con una o dos frases de contexto. Al hacer clic solo se rellena el campo de entrada; nunca se envía.",
      "fr": "Affiche 1 à 3 prochaines actions cliquables sous les réponses, avec une ou deux phrases de contexte. Un clic remplit uniquement le champ de saisie ; rien n'est envoyé automatiquement.",
      "pt": "Mostra de 1 a 3 próximas ações clicáveis sob as respostas, com uma ou duas frases de contexto. Clicar apenas preenche o campo de entrada; nada é enviado automaticamente.",
      "ru": "Показывает 1–3 действия, на которые можно нажать, под ответами и одну или две фразы контекста. Нажатие только заполняет поле ввода; отправка не выполняется."
    }
  },
  "caesura": {
    "title": {
      "en": "Caesura · Closing note",
      "zh": "休止符",
      "ja": "Caesura · 締めくくりメモ",
      "de": "Caesura · Abschlussnotiz",
      "es": "Caesura · Nota de cierre",
      "fr": "Caesura · Note de fin",
      "pt": "Caesura · Nota de encerramento",
      "ru": "Caesura · Заключительная заметка"
    },
    "description": {
      "en": "Save a private closing note at the end of a conversation to record your progress or what you learned without continuing the conversation.",
      "zh": "在对话末尾保存私人结语，记录工作进度或理解笔记，而无需进一步对话。",
      "ja": "会話の最後に自分だけの締めくくりメモを保存し、会話を続けずに作業の進捗や理解したことを記録できます。",
      "de": "Speichere am Ende einer Unterhaltung eine private Abschlussnotiz, um deinen Arbeitsfortschritt oder deine Erkenntnisse festzuhalten, ohne das Gespräch fortzusetzen.",
      "es": "Guarda una nota privada al final de la conversación para registrar tus avances o lo que has entendido sin continuar la conversación.",
      "fr": "Enregistrez une note privée à la fin de la conversation pour consigner vos progrès ou ce que vous avez compris, sans poursuivre la conversation.",
      "pt": "Salve uma nota privada ao fim da conversa para registrar o andamento do trabalho ou o que você entendeu sem continuar a conversa.",
      "ru": "Сохраните личную заметку в конце разговора, чтобы записать, как продвигается работа или что вы поняли, не продолжая разговор."
    }
  },
  "agentPreset": {
    "title": {
      "en": "Agent preset switch",
      "zh": "切换智能体预设",
      "ja": "エージェントプリセットの切り替え",
      "de": "Agentenvoreinstellung wechseln",
      "es": "Cambiar el ajuste preestablecido del agente",
      "fr": "Changer de préréglage de l’agent",
      "pt": "Mudar a predefinição do agente",
      "ru": "Смена предустановки агента"
    },
    "description": {
      "en": "When the session is idle, switch agent presets from the header or with /agent-preset-switch. You’ll be asked to confirm if the switch removes or disables plugins.",
      "zh": "会话空闲时，可通过标题栏或 /agent-preset-switch 切换智能体预设。如果切换会移除或停用插件，系统会先请你确认。",
      "ja": "セッションの待機中に、ヘッダーまたは /agent-preset-switch でエージェントプリセットを切り替えられます。プラグインが削除または無効化される場合は、切り替える前に確認を求められます。",
      "de": "Wenn die Sitzung inaktiv ist, kannst du die Agentenvoreinstellung über die Kopfzeile oder mit /agent-preset-switch wechseln. Werden dabei Plugins entfernt oder deaktiviert, wirst du vorher um Bestätigung gebeten.",
      "es": "Cuando la sesión esté inactiva, puedes cambiar el ajuste preestablecido del agente desde la cabecera o con /agent-preset-switch. Se te pedirá confirmación si el cambio elimina o desactiva plugins.",
      "fr": "Quand la session est inactive, changez le préréglage de l’agent depuis l’en-tête ou avec /agent-preset-switch. Une confirmation vous sera demandée si le changement supprime ou désactive des plugins.",
      "pt": "Quando a sessão está inativa, podes mudar a predefinição do agente no cabeçalho ou com /agent-preset-switch. Se a mudança remover ou desativar plugins, ser-te-á pedida uma confirmação.",
      "ru": "Пока сеанс не занят, предустановку агента можно сменить в заголовке сеанса или командой /agent-preset-switch. Если при этом будут удалены или отключены плагины, потребуется подтверждение."
    }
  },
  "modelPresets": {
    "title": {
      "en": "Model presets",
      "zh": "模型预设",
      "ja": "モデルのプリセット",
      "de": "Modellvorgaben",
      "es": "Preajustes de modelo",
      "fr": "Préréglages de modèle",
      "pt": "Predefinições de modelo",
      "ru": "Пресеты моделей"
    },
    "description": {
      "en": "Save a model and its reasoning effort together, then switch presets in the model menu.",
      "zh": "把常用的模型和推理等级存为预设，在输入框的模型菜单中一键切换。",
      "ja": "よく使うモデルと推論強度の組み合わせを保存し、モデルメニューからワンクリックで切り替えられます。",
      "de": "Speichern Sie Modell und Denkaufwand zusammen und wechseln Sie die Vorgabe direkt im Modellmenü.",
      "es": "Guarda combinaciones de modelo y esfuerzo de razonamiento y elígelas desde el menú de modelos.",
      "fr": "Enregistrez un modèle et son niveau d’effort de raisonnement, puis changez de préréglage dans le menu des modèles.",
      "pt": "Salve o modelo e o esforço de raciocínio juntos e alterne entre as predefinições no menu de modelos.",
      "ru": "Сохраняйте модель и глубину рассуждений в одном пресете и переключайтесь между пресетами в меню моделей."
    }
  },
  "sounds": {
    "title": {
      "en": "Session sounds",
      "zh": "会话声音提醒",
      "ja": "セッション通知音",
      "de": "Sitzungstöne",
      "es": "Sonidos de sesión",
      "fr": "Sons de session",
      "pt": "Sons da sessão",
      "ru": "Звуки сеансов"
    },
    "description": {
      "en": "Choose system sounds or import your own for completed replies, subagent completions, questions, plan reviews, and approval requests in the desktop app.",
      "zh": "在桌面版中，为主会话完成、子智能体完成、助手提问、计划审阅和请求审批分别选择本机系统音或导入自己的提示音。",
      "ja": "デスクトップ版で、メインセッションの完了、サブエージェントの完了、アシスタントからの質問、計画のレビュー、承認リクエストごとにシステム音を選択したり、音声ファイルを読み込んだりできます。",
      "de": "Wähle in der Desktop-App Systemtöne oder importiere eigene Töne für fertige Antworten, abgeschlossene Unteragenten, Fragen des Assistenten, Planprüfungen und Genehmigungsanfragen.",
      "es": "En la aplicación de escritorio, elige sonidos del sistema o importa los tuyos para las respuestas completadas, los subagentes terminados, las preguntas, las revisiones de planes y las solicitudes de aprobación.",
      "fr": "Dans l’application de bureau, choisissez des sons système ou importez les vôtres pour les réponses terminées, les sous-agents terminés, les questions, les plans à examiner et les demandes d’approbation.",
      "pt": "No aplicativo de desktop, escolha sons do sistema ou importe os seus para respostas concluídas, subagentes concluídos, perguntas, revisões de planos e solicitações de aprovação.",
      "ru": "В настольном приложении можно выбрать системные звуки или импортировать свои для готовых ответов, завершённых субагентов, вопросов ассистента, проверки планов и запросов на подтверждение."
    }
  },
  "unread": {
    "title": {
      "en": "Unread? No rush.",
      "zh": "未读呢，别急",
      "ja": "未読、急がないで",
      "de": "Ungelesen? Nur keine Eile.",
      "es": "¿No leído? Sin prisa.",
      "fr": "Non lu ? Rien ne presse.",
      "pt": "Não lido? Sem pressa.",
      "ru": "Непрочитанное? Не спеши."
    },
    "description": {
      "en": "Persist unread session reminders across restarts and independently toggle read conditions: continuous stay, scrolling to the bottom after other conditions are met, and replying.",
      "zh": "重启 DSH 后保留未读会话标记，并可独立开关各项已读条件：连续停留、在满足其他条件后滚到底部与发送回复时标记已读。",
      "ja": "DSH の再起動後も未読セッションの目印を保持し、連続滞在、他の条件を満たした後の末尾スクロール、返信時の既読化を個別に切り替えられます。",
      "de": "Behält Ungelesen-Markierungen über DSH-Neustarts hinweg bei und lässt einzelne Gelesen-Bedingungen separat schalten: fortlaufende Verweildauer, Scrollen nach unten nach allen anderen Bedingungen und Antworten.",
      "es": "Conserva las marcas de sesiones no leídas tras reiniciar DSH y permite activar por separado las condiciones de lectura: permanencia continua, bajar al final tras las demás condiciones y responder.",
      "fr": "Conserve les rappels de sessions non lues après le redémarrage de DSH et permet d’activer séparément chaque condition de lecture : présence continue, défilement en bas après les autres conditions et réponse.",
      "pt": "Mantém os avisos de sessões não lidas após reiniciar o DSH e permite ativar separadamente cada condição de leitura: permanência contínua, rolar até o fim após as demais condições e responder.",
      "ru": "Сохраняет метки непрочитанных сессий после перезапуска DSH и позволяет отдельно включать условия прочтения: непрерывный просмотр, прокрутку до конца после остальных условий и ответ."
    }
  },
  "rewind": {
    "title": {
      "en": "Left Unsaid",
      "zh": "君子未言",
      "ja": "言わぬが花",
      "de": "Schweigen ist Gold",
      "es": "En boca cerrada",
      "fr": "Les écrits attendent",
      "pt": "Nem dito nem feito",
      "ru": "Пока слово не вылетело"
    },
    "description": {
      "en": "Rewind to an earlier message, restore its text and attachments to the composer, and archive the original conversation.",
      "zh": "回退到先前发送的消息，将正文和附件放回输入框，并归档原会话。",
      "ja": "会話を以前のメッセージまで巻き戻し、本文と添付ファイルを入力欄に戻して、元の会話をアーカイブします。",
      "de": "Spule eine Unterhaltung zu einer früheren Nachricht zurück, um ihren Text und ihre Anhänge wieder ins Eingabefeld zu übernehmen und die ursprüngliche Unterhaltung zu archivieren.",
      "es": "Rebobina la conversación hasta un mensaje anterior, recupera su texto y sus archivos adjuntos en el cuadro de escritura y archiva la conversación original.",
      "fr": "Revenez à un message précédent, récupérez son texte et ses pièces jointes dans la zone de saisie, puis archivez la conversation d’origine.",
      "pt": "Retroceda a conversa até uma mensagem anterior, restaure seu texto e seus anexos no campo de entrada e arquive a conversa original.",
      "ru": "Откатите диалог к более раннему сообщению, верните его текст и вложения в поле ввода и отправьте исходный диалог в архив."
    }
  },
  "mention": {
    "title": {
      "en": "Reference in new chat",
      "zh": "引用到新对话",
      "ja": "新しいチャットで参照",
      "de": "Verweis im neuen Chat",
      "es": "Referencia en un chat nuevo",
      "fr": "Citer dans une nouvelle discussion",
      "pt": "Referência em uma nova conversa",
      "ru": "Ссылка в новом чате"
    },
    "description": {
      "en": "Collect references to one or more sessions in a new chat draft.",
      "zh": "把一个或多个会话的标题引用追加到新对话草稿。",
      "ja": "複数のセッションへの参照を新しいチャットの下書きにまとめられます。",
      "de": "Sammeln Sie Verweise auf eine oder mehrere Sitzungen im Entwurf eines neuen Chats.",
      "es": "Reúne referencias a una o varias sesiones en el borrador de un chat nuevo.",
      "fr": "Réunissez des références à plusieurs sessions dans le brouillon d’une nouvelle discussion.",
      "pt": "Reúna referências a uma ou mais sessões no rascunho de uma nova conversa.",
      "ru": "Соберите ссылки на одну или несколько сессий в черновике нового чата."
    }
  },
  "archive": {
    "title": {
      "en": "View archived chats",
      "zh": "查看归档会话",
      "ja": "アーカイブした会話を表示",
      "de": "Archivierte Chats ansehen",
      "es": "Ver chats archivados",
      "fr": "Lire les discussions archivées",
      "pt": "Ver conversas arquivadas",
      "ru": "Просмотр архивных чатов"
    },
    "description": {
      "en": "Read archived chats from the sidebar, search or a chat menu without restoring them.",
      "zh": "从侧栏、搜索结果或会话菜单直接查看归档会话，无需取消归档。",
      "ja": "サイドバー、検索結果、会話のメニューから、アーカイブを解除せずに会話を読めます。",
      "de": "Lies archivierte Chats über die Seitenleiste, die Suchergebnisse oder das Chatmenü, ohne sie aus dem Archiv zu holen.",
      "es": "Lee chats archivados desde la barra lateral, los resultados de búsqueda o el menú del chat sin desarchivarlos.",
      "fr": "Lisez les discussions archivées depuis la barre latérale, les résultats de recherche ou le menu de la discussion sans les désarchiver.",
      "pt": "Leia conversas arquivadas pela barra lateral, pelos resultados da busca ou pelo menu da conversa sem desarquivá-las.",
      "ru": "Читайте архивные чаты из боковой панели, результатов поиска или меню чата, оставляя их в архиве."
    }
  },
  "translate": {
    "title": {
      "en": "Message translation",
      "zh": "消息翻译",
      "ja": "メッセージ翻訳",
      "de": "Nachrichtenübersetzung",
      "es": "Traducción de mensajes",
      "fr": "Traduction des messages",
      "pt": "Tradução de mensagens",
      "ru": "Перевод сообщений"
    },
    "description": {
      "en": "Adds a Translate action under each message; streams Markdown translations using the LLM already configured in DSH.",
      "zh": "在每条消息下添加翻译按钮，点击后调用 DSH 已配置的模型流式译出并保留 Markdown 格式。",
      "ja": "各メッセージに翻訳ボタンを追加し、DSH に設定済みの LLM を使って Markdown 形式でストリーミング翻訳します。",
      "de": "Fügt jeder Nachricht eine Übersetzen-Schaltfläche hinzu und streamt Markdown-Übersetzungen über das in DSH konfigurierte LLM.",
      "es": "Añade un botón de traducción a cada mensaje y transmite traducciones en Markdown usando el LLM configurado en DSH.",
      "fr": "Ajoute un bouton de traduction sous chaque message et diffuse la traduction en Markdown via le LLM configuré dans DSH.",
      "pt": "Adiciona um botão de tradução em cada mensagem e transmite traduções em Markdown usando o LLM configurado no DSH.",
      "ru": "Добавляет кнопку перевода к каждому сообщению и в потоке выводит перевод в Markdown через настроенную в DSH LLM."
    }
  },
  "queue": {
    "title": {
      "en": "Queue send indicator",
      "zh": "排队发送提示",
      "ja": "送信キュー表示",
      "de": "Anzeige für die Sendewarteschlange",
      "es": "Indicador de envío en cola",
      "fr": "Indicateur de mise en file d’attente",
      "pt": "Indicador de envio em fila",
      "ru": "Индикатор отправки в очередь"
    },
    "description": {
      "en": "Shows a queue icon when Enter or Mod+Enter would queue the message.",
      "zh": "按 Enter 或 Mod+Enter 会将消息加入队列时，发送按钮显示排队图标。",
      "ja": "Enter または Mod+Enter でメッセージがキューに入るとき、送信ボタンにキューアイコンを表示します。",
      "de": "Zeigt ein Warteschlangensymbol, wenn Enter oder Mod+Enter die Nachricht einreihen würde.",
      "es": "Muestra un icono de cola cuando Enter o Mod+Enter pondría el mensaje en cola.",
      "fr": "Affiche une icône de file d’attente lorsque Entrée ou Mod+Entrée mettrait le message en attente.",
      "pt": "Mostra um ícone de fila quando Enter ou Mod+Enter colocaria a mensagem na fila.",
      "ru": "Показывает значок очереди, если Enter или Mod+Enter поставит сообщение в очередь."
    }
  },
  "autoPin": {
    "title": {
      "en": "Autopin",
      "zh": "入木三分",
      "ja": "はじめの画鋲",
      "de": "Gleich angeheftet",
      "es": "Fijado de entrada",
      "fr": "Épinglé d’entrée",
      "pt": "Fixado desde o início",
      "ru": "Закреплено с первого шага"
    },
    "description": {
      "en": "Pins a new session in the sidebar when you send its first message.",
      "zh": "发出首条消息时，自动将新会话加入侧栏置顶区。",
      "ja": "最初のメッセージを送信すると、新しいセッションをサイドバーにピン留めします。",
      "de": "Heftet eine neue Sitzung in der Seitenleiste an, sobald Sie die erste Nachricht senden.",
      "es": "Fija una sesión nueva en la barra lateral al enviar el primer mensaje.",
      "fr": "Épingle une nouvelle session dans la barre latérale lorsque vous envoyez le premier message.",
      "pt": "Fixa uma nova sessão na barra lateral quando você envia a primeira mensagem.",
      "ru": "Закрепляет новый сеанс на боковой панели, когда вы отправляете первое сообщение."
    }
  },
  "distill": {
    "title": {
      "en": "Session distill",
      "zh": "会话提炼",
      "ja": "セッション抽出",
      "de": "Sitzung destillieren",
      "es": "Destilar sesión",
      "fr": "Distiller la session",
      "pt": "Destilar sessão",
      "ru": "Выжимка сессии"
    },
    "description": {
      "en": "Distill a conversation up to any completed turn into a structured new chat in the same workspace, leaving the original untouched.",
      "zh": "按骨架、摘要或详细档位将对话截至任一已完成轮次提炼为同工作区的结构化新会话，保留原会话不变。",
      "ja": "完了した任意のターンまでの会話を3段階の粒度で同じワークスペースの新しい構造化チャットに抽出し、元のセッションをそのまま残します。",
      "de": "Destilliert eine Unterhaltung bis zu einer abgeschlossenen Runde in drei Detailstufen in einen neuen strukturierten Chat im selben Arbeitsbereich.",
      "es": "Destila una conversación hasta cualquier turno completado en un nuevo chat estructurado del mismo espacio de trabajo en tres niveles de detalle.",
      "fr": "Distille une conversation jusqu’à un tour terminé vers une nouvelle discussion structurée du même espace de travail selon trois niveaux de détail.",
      "pt": "Destila uma conversa até qualquer turno concluído em um novo chat estruturado no mesmo espaço de trabalho em três níveis de detalhe.",
      "ru": "Извлекает диалог до любого завершённого хода в новый структурированный чат той же рабочей области с тремя уровнями подробности."
    }
  },
  "preview": {
    "title": {
      "en": "Workspace files",
      "zh": "工作区文件",
      "ja": "ワークスペースのファイル",
      "de": "Arbeitsbereichsdateien",
      "es": "Archivos del espacio de trabajo",
      "fr": "Fichiers de l’espace de travail",
      "pt": "Arquivos do espaço de trabalho",
      "ru": "Файлы рабочей области"
    },
    "description": {
      "en": "Select the workspace name below the session list in the left sidebar to browse or search the current session’s working directory. Select a file to open it in the built-in preview. Requires DeepSeek Harness 0.2.2-rc.5.",
      "zh": "点击左侧边栏中会话列表下方的工作区名称，即可浏览或搜索当前会话的工作目录。选择文件即可打开内置预览。需要 DeepSeek Harness 0.2.2-rc.5。",
      "ja": "左サイドバーのセッション一覧の下にあるワークスペース名を選ぶと、現在のセッションの作業ディレクトリを閲覧・検索できます。ファイルを選ぶと、組み込みのプレビューで開きます。DeepSeek Harness 0.2.2-rc.5 が必要です。",
      "de": "Wählen Sie den Arbeitsbereichsnamen unter der Sitzungsliste in der linken Seitenleiste, um das Arbeitsverzeichnis der aktuellen Sitzung zu durchsuchen. Wählen Sie eine Datei aus, um sie in der integrierten Vorschau zu öffnen. Erfordert DeepSeek Harness 0.2.2-rc.5.",
      "es": "Selecciona el nombre del espacio de trabajo debajo de la lista de sesiones en la barra lateral izquierda para explorar el directorio de trabajo de la sesión actual o buscar en él. Selecciona un archivo para abrirlo en la vista previa integrada. Requiere DeepSeek Harness 0.2.2-rc.5.",
      "fr": "Sélectionnez le nom de l’espace de travail sous la liste des sessions dans la barre latérale gauche pour parcourir le répertoire de travail de la session en cours ou y effectuer une recherche. Sélectionnez un fichier pour l’ouvrir dans l’aperçu intégré. Nécessite DeepSeek Harness 0.2.2-rc.5.",
      "pt": "Selecione o nome do espaço de trabalho abaixo da lista de sessões na barra lateral esquerda para explorar ou pesquisar no diretório de trabalho da sessão atual. Selecione um arquivo para abri-lo na prévia integrada. Requer o DeepSeek Harness 0.2.2-rc.5.",
      "ru": "Выберите название рабочей области под списком сеансов на левой боковой панели, чтобы просматривать рабочий каталог текущего сеанса и искать в нём файлы. Выберите файл, чтобы открыть его во встроенном предпросмотре. Требуется DeepSeek Harness 0.2.2-rc.5."
    }
  },
  "badge": {
    "title": {
      "en": "Workspace Title Badge",
      "zh": "工作区标题标签",
      "ja": "セッションヘッダーにワークスペース名",
      "de": "Arbeitsbereichsname im Sitzungskopf",
      "es": "Nombre del espacio de trabajo en la cabecera de la sesión",
      "fr": "Nom de l'espace de travail dans l'en-tête de session",
      "pt": "Nome do espaço de trabalho no cabeçalho da sessão",
      "ru": "Имя рабочей области в заголовке сеанса"
    },
    "description": {
      "en": "Show the session's workspace beside its title.",
      "zh": "在会话标题旁显示所属工作区。",
      "ja": "サイドバーがセッションを 1 つのリストで表示しているとき、開いているセッションのタイトルの横にワークスペース名を表示します。名前の横の省略記号、または名前の右クリックから、サイドバーのワークスペース操作メニューを開けます。ワークスペースの削除は含みません。ワークスペース別の表示では既に名前が出るため表示しません。名前の変更には追従し、どのワークスペースにも属さないセッションでは表示しません。",
      "de": "Zeigt den Arbeitsbereichsnamen der geöffneten Sitzung neben ihrem Titel, solange die Seitenleiste die Sitzungen in einer einzigen Liste zeigt. Ein Auslassungszeichen neben dem Namen oder ein Rechtsklick darauf öffnet das Aktionsmenü des Arbeitsbereichs aus der Seitenleiste, ohne den Arbeitsbereich zu löschen. Gruppierte Ansichten nennen den Arbeitsbereich bereits, dort bleibt die Beschriftung aus. Der Name folgt einer Umbenennung; Sitzungen ohne Arbeitsbereich zeigen keinen.",
      "es": "Muestra el nombre del espacio de trabajo de la sesión abierta junto a su título mientras la barra lateral lista las sesiones en una sola lista. Un botón de puntos suspensivos junto al nombre, o un clic derecho sobre él, abre el menú de acciones del espacio de trabajo de la barra lateral, sin borrar el espacio de trabajo. Las vistas agrupadas ya nombran cada espacio de trabajo, así que allí la etiqueta no aparece. La etiqueta sigue a un cambio de nombre; una sesión sin espacio de trabajo no muestra ninguna.",
      "fr": "Affiche le nom de l'espace de travail de la session ouverte à côté de son titre tant que la barre latérale liste les sessions en une seule liste. Un bouton à points de suspension à côté du nom, ou un clic droit sur celui-ci, ouvre le menu d'actions de l'espace de travail de la barre latérale, sans supprimer l'espace de travail. Les vues groupées nomment déjà chaque espace de travail, la mention y reste donc masquée. Le nom suit un renommage ; une session hors espace de travail n'en affiche aucun.",
      "pt": "Mostra o nome do espaço de trabalho da sessão aberta ao lado do título enquanto a barra lateral lista as sessões em uma única lista. Um botão de reticências ao lado do nome, ou um clique com o botão direito sobre ele, abre o menu de ações do espaço de trabalho da barra lateral, sem excluir o espaço de trabalho. As visualizações agrupadas já nomeiam cada espaço de trabalho, então o rótulo fica oculto nelas. O nome acompanha renomeações; uma sessão sem espaço de trabalho não mostra nenhum.",
      "ru": "Показывает имя рабочей области открытого сеанса рядом с его заголовком, пока боковая панель выводит сеансы одним списком. Кнопка с многоточием рядом с именем или щелчок правой кнопкой по имени открывает меню действий рабочей области из боковой панели без удаления рабочей области. В сгруппированных представлениях имена уже видны, поэтому подпись там скрыта. Имя обновляется при переименовании; сеанс вне рабочей области ничего не показывает."
    }
  },
  "preset": {
    "title": {
      "en": "Workspace Default Preset",
      "zh": "工作区默认预设",
      "ja": "ワークスペースの Agent 既定値",
      "de": "Arbeitsbereich-Agent-Standards",
      "es": "Valores predeterminados de agente por espacio de trabajo",
      "fr": "Valeurs par défaut d’agent par espace de travail",
      "pt": "Padrões de agente por espaço de trabalho",
      "ru": "Пресеты агента для рабочих пространств"
    },
    "description": {
      "en": "Keep a default agent preset for each workspace.",
      "zh": "为每个工作区记住默认智能体预设。",
      "ja": "ワークスペースごとに既定の Agent プリセットを .dsh/agent-preset.json に保存し、そのワークスペースの新しいセッションで使います。ワークスペースのメニューから変更できます。",
      "de": "Speichert pro Arbeitsbereich ein Standard-Agent-Preset in .dsh/agent-preset.json und verwendet es für neue Sitzungen. Das Menü des Arbeitsbereichs ändert es.",
      "es": "Guarda un preset de agente predeterminado por espacio de trabajo en .dsh/agent-preset.json y lo usa para las sesiones nuevas. El menú del espacio de trabajo lo cambia.",
      "fr": "Enregistre un preset d’agent par défaut pour chaque espace de travail dans .dsh/agent-preset.json et l’utilise pour ses nouvelles sessions. Le menu de l’espace de travail le modifie.",
      "pt": "Guarda um preset de agente padrão por espaço de trabalho em .dsh/agent-preset.json e o usa nas novas sessões. O menu do espaço de trabalho altera.",
      "ru": "Хранит пресет агента по умолчанию для каждого рабочего пространства в .dsh/agent-preset.json и использует его в новых сеансах. Меню рабочего пространства меняет его."
    }
  },
  "afterArchive": {
    "title": {
      "en": "Stay in workspace after archiving",
      "zh": "归档后留在工作区",
      "ja": "アーカイブ後もワークスペースを維持",
      "de": "Nach dem Archivieren im Arbeitsbereich bleiben",
      "es": "Seguir en el espacio de trabajo al archivar",
      "fr": "Rester dans l’espace de travail après archivage",
      "pt": "Permanecer no espaço de trabalho ao arquivar",
      "ru": "Оставаться в рабочей области после архивации"
    },
    "description": {
      "en": "Archiving the current session in this window opens a new conversation in the same workspace, reusing its new session draft.",
      "zh": "在本窗口归档当前会话后，自动打开原工作区的新对话，沿用该工作区的新会话草稿。",
      "ja": "このウィンドウで現在のセッションをアーカイブすると、同じワークスペースで新しい会話を開き、新規セッションの下書きを引き継ぎます。",
      "de": "Wenn du die aktuelle Sitzung in diesem Fenster archivierst, öffnet sich im selben Arbeitsbereich eine neue Sitzung mit dem dort gespeicherten Entwurf.",
      "es": "Al archivar la sesión actual en esta ventana, se abre una conversación en el mismo espacio de trabajo con el borrador de la nueva sesión.",
      "fr": "Archiver la session en cours dans cette fenêtre ouvre une nouvelle conversation dans le même espace de travail et reprend le brouillon de la nouvelle session.",
      "pt": "Ao arquivar a sessão atual nesta janela, uma conversa é aberta no mesmo espaço de trabalho com o rascunho da nova sessão.",
      "ru": "При архивации текущего сеанса в этом окне откроется новый диалог в той же рабочей области с сохранённым черновиком нового сеанса."
    }
  },
  "iceberg": {
    "title": {
      "en": "Tip of the iceberg",
      "zh": "冰山一角",
      "ja": "氷山の一角",
      "de": "Spitze des Eisbergs",
      "es": "La punta del iceberg",
      "fr": "La partie émergée",
      "pt": "Ponta do iceberg",
      "ru": "Верхушка айсберга"
    },
    "description": {
      "en": "Shows project line counts and language mix in a native-style file tree with switchable sort orders and instant filtering.",
      "zh": "在右侧栏以同构文件树展示项目代码行数与语言构成，支持混排、目录优先和按名称排序及即时文件筛选。",
      "ja": "右サイドバーでコード行数と言語構成をファイルツリー表示し、並び替えと即時絞り込みに対応します。",
      "de": "Zeigt Codezeilen und Sprachverteilung im Dateibaum der rechten Seitenleiste mit umschaltbarer Sortierung und Filterung.",
      "es": "Muestra líneas de código e idiomas en un árbol de archivos lateral con orden cambiable y filtrado instantáneo.",
      "fr": "Affiche les lignes de code et les langages dans une arborescence latérale avec tri configurable et filtrage instantané.",
      "pt": "Mostra linhas de código e linguagens em uma árvore lateral com ordenação alternável e filtragem instantânea.",
      "ru": "Показывает объём кода и языки в дереве файлов боковой панели с переключением сортировки и мгновенным фильтром."
    }
  },
  "atelier": {
    "title": {
      "en": "Repo Atelier",
      "zh": "版本工作台",
      "ja": "Repo Atelier",
      "de": "Repo Atelier",
      "es": "Repo Atelier",
      "fr": "Repo Atelier",
      "pt": "Repo Atelier",
      "ru": "Repo Atelier"
    },
    "description": {
      "en": "Adds a version control tab to the right Sidebar for Git and Jujutsu repositories: working changes with file diffs, plus commit history with a lane graph and commit details. Browsing is read-only apart from Sync, branch and tag actions, and commit actions: branch and tag menus check out, rename, delete, merge, rebase, push, delete, or push refs; the commit menu creates tags and branches, checks out, cherry-picks, reverts, drops, merges, rebases, and resets at a commit. A remote-branch badge creates a tracking local branch, deletes the branch on its remote, merges it, or pulls it into the current branch. Conflicting writes are aborted; reset Hard discards index and working changes only after that mode is chosen. It never stages, force-pushes, edits conflicts, or creates a remote branch. Jujutsu may snapshot the working copy while reading.",
      "zh": "在右侧栏加一个版本工作台页签，支持 Git 与 Jujutsu 仓库：工作改动及文件 diff，提交历史与 lane 图、提交详情。浏览只读，写入来自同步、分支/标签操作与提交操作：分支与标签菜单可检出、重命名、删除、合并、变基、推送、删除或推送引用；提交菜单可创建标签与分支、检出提交、拣选、还原、丢弃、合并、变基与重置。远程分支徽标可创建跟踪本地分支、删除远程分支、合并或拉取到当前分支。冲突的写操作会自动中止；只有选择 Hard 重置时才会丢弃索引与工作区改动。不会暂存、强制推送、编辑冲突或创建远程分支。Jujutsu 读取时可能快照工作副本。",
      "ja": "右サイドバーに Git と Jujutsu リポジトリ向けのバージョン管理タブを追加します。作業中の変更とファイル差分、コミット履歴の lane グラフとコミット詳細を表示します。閲覧は読み取り専用で、書き込みは同期、ブランチ/タグ操作、コミット操作です。ブランチとタグのメニューは参照のチェックアウト、名前変更、削除、マージ、リベース、プッシュ、削除、プッシュを行い、コミットメニューはタグとブランチの作成、チェックアウト、チェリーピック、リバート、ドロップ、マージ、リベース、リセットを行います。リモートブランチのバッジから、追跡するローカルブランチの作成、リモートブランチの削除、現在のブランチへのマージやプルができます。競合した書き込みは中止され、Hard リセットはそのモードを選んだときだけインデックスと作業ツリーの変更を破棄します。ステージ、強制プッシュ、競合編集、リモートブランチ作成は行いません。Jujutsu は読み取り時に作業コピーをスナップショットする場合があります。",
      "de": "Fügt der rechten Seitenleiste einen Tab zur Versionsverwaltung für Git- und Jujutsu-Repositories hinzu: laufende Änderungen mit Datei-Diffs sowie Commit-Verlauf mit Lane-Graph und Commit-Details. Das Durchsehen ist schreibgeschützt bis auf Sync, Branch- und Tag-Aktionen sowie Commit-Aktionen: Branch- und Tag-Menüs checken aus, benennen um, löschen, mergen, rebasen, pushen, löschen oder pushen Refs; das Commit-Menü erstellt Tags und Branches, checkt aus, pickt, revertiert, verwirft, mergt, rebased oder setzt auf einen Commit zurück. Ein Remote-Branch-Badge erstellt einen trackingenden lokalen Branch, löscht den Branch auf dem Remote, mergt ihn oder pullt ihn in den aktuellen Branch. Kollidierende Schreibvorgänge werden abgebrochen; ein Hard-Reset verwirft Index- und Arbeitsbaumänderungen erst nach dieser Auswahl. Es wird nicht bereitgestellt, force-gepusht, Konflikte editiert oder ein Remote-Branch erstellt. Jujutsu kann beim Lesen die Arbeitskopie als Snapshot sichern.",
      "es": "Añade una pestaña de control de versiones a la barra lateral derecha para repositorios Git y Jujutsu: cambios en curso con sus diferencias de archivo, historial de commits con un gráfico de carriles y detalle de cada commit. Explorar es de solo lectura salvo Sincronizar, las acciones de rama o etiqueta y las acciones de commit: los menús de rama y etiqueta cambian, renombran, eliminan, fusionan, rebasan, publican, eliminan o publican referencias; el menú de commit crea etiquetas y ramas, cambia, aplica, revierte, descarta, fusiona, rebasa o restablece en un commit. Una rama remota permite crear una rama local que la sigue, eliminarla en su remoto, fusionarla o traerla a la rama actual. Las escrituras con conflicto se cancelan; el restablecimiento Hard solo descarta cambios del índice y del árbol de trabajo tras elegir ese modo. No indexa, fuerza el push, edita conflictos ni crea ramas remotas. Jujutsu puede capturar la copia de trabajo al leer.",
      "fr": "Ajoute un onglet de gestion de versions à la barre latérale droite pour les dépôts Git et Jujutsu : modifications en cours avec leurs diffs, historique des commits avec un graphe de voies et détail d’un commit. La consultation est en lecture seule hormis la synchronisation, les actions de branche ou d’étiquette et les actions de commit : les menus de branche et d’étiquette extraient, renomment, suppriment, fusionnent, rebasent, poussent, suppriment ou poussent des références ; le menu de commit crée des étiquettes et des branches, extrait, applique, annule, abandonne, fusionne, rebase ou réinitialise sur un commit. Une branche distante permet de créer une branche locale qui la suit, de la supprimer sur son dépôt distant, de la fusionner ou de la récupérer dans la branche actuelle. Une écriture en conflit est annulée ; la réinitialisation Hard n’abandonne les modifications de l’index et de la copie de travail qu’après ce choix. Elle n’indexe, ne force le push, n’édite de conflit et ne crée de branche distante. Jujutsu peut enregistrer la copie de travail lors de la lecture.",
      "pt": "Adiciona uma aba de controle de versão à barra lateral direita para repositórios Git e Jujutsu: alterações em andamento com diffs, histórico de commits com gráfico de faixas e detalhes do commit. Navegar é somente leitura exceto Sincronizar, ações de branch ou tag e ações de commit: os menus de branch e tag fazem checkout, renomeiam, excluem, mesclam, rebaseiam, enviam, excluem ou enviam referências; o menu de commit cria tags e branches, faz checkout, aplica, reverte, descarta, mescla, rebaseia ou redefine em um commit. Um branch remoto permite criar um branch local que o rastreia, excluí-lo no remoto, mesclá-lo ou trazê-lo para o branch atual. Escritas com conflito são canceladas; a redefinição Hard só descarta alterações do índice e da árvore de trabalho após escolher esse modo. Não prepara, não faz push forçado, não edita conflitos nem cria branch remoto. Jujutsu pode capturar a cópia de trabalho durante a leitura.",
      "ru": "Добавляет вкладку контроля версий на правую боковую панель для репозиториев Git и Jujutsu: текущие изменения с диффами файлов, историю коммитов с графом веток и подробностями коммита. Просмотр только для чтения, кроме синхронизации, действий с ветками и тегами и действий с коммитами: меню веток и тегов переключает, переименовывает, удаляет, сливает, перебазирует, отправляет, удаляет или отправляет ссылки; меню коммитов создаёт теги и ветки, переключается, применяет, отменяет, удаляет, сливает, перебазирует или сбрасывает на коммит. Удалённая ветка позволяет создать отслеживающую локальную ветку, удалить её на удалённом репозитории, слить или получить в текущую ветку. Конфликтующие операции отменяются; Hard-сброс отбрасывает изменения индекса и рабочей копии только после выбора этого режима. Ничего не индексируется, не пушится принудительно, конфликты не редактируются, удалённая ветка не создаётся. Jujutsu может делать снимок рабочей копии при чтении."
    }
  },
  "notes": {
    "title": {
      "en": "Sideby Note",
      "zh": "边记部",
      "ja": "Sideby Note",
      "de": "Sideby Note",
      "es": "Sideby Note",
      "fr": "Sideby Note",
      "pt": "Sideby Note",
      "ru": "Sideby Note"
    },
    "description": {
      "en": "Jot down ideas while the agent works. Save notes by workspace and view them all in one place.",
      "zh": "趁 agent 工作时随手记。便笺按工作区保存，也可在全局查看。",
      "ja": "エージェントが作業している間にアイデアをメモ。ワークスペースごとに保存し、まとめて確認できます。",
      "de": "Ideen notieren, während der Agent arbeitet. Notizen nach Arbeitsbereich speichern und alle gemeinsam ansehen.",
      "es": "Anota ideas mientras trabaja el agente. Guarda notas por espacio de trabajo y consúltalas todas en un solo lugar.",
      "fr": "Notez vos idées pendant que l’agent travaille. Enregistrez vos notes par espace de travail et retrouvez-les toutes au même endroit.",
      "pt": "Anote ideias enquanto o agente trabalha. Salve notas por espaço de trabalho e veja todas em um só lugar.",
      "ru": "Записывайте идеи, пока агент работает. Сохраняйте заметки по рабочим областям и просматривайте их все вместе."
    }
  },
  "resonance": {
    "title": {
      "en": "Resonance mode",
      "zh": "共鸣模式",
      "ja": "共鳴モード",
      "de": "Resonanzmodus",
      "es": "Modo Resonancia",
      "fr": "Mode Résonance",
      "pt": "Modo Ressonância",
      "ru": "Режим резонанса"
    },
    "description": {
      "en": "Read papers and ask the model to respond to selected annotations.",
      "zh": "共同阅读论文，选中批注后呼唤模型回应。",
      "ja": "論文を読み、選んだ注釈への応答をモデルに求めます。",
      "de": "Fachartikel lesen und das Modell um Antworten auf ausgewählte Anmerkungen bitten.",
      "es": "Lee artículos y pide al modelo que responda a las anotaciones seleccionadas.",
      "fr": "Lisez des articles et demandez au modèle de répondre aux annotations sélectionnées.",
      "pt": "Leia artigos e peça ao modelo que responda às anotações selecionadas.",
      "ru": "Читайте статьи и просите модель ответить на выбранные аннотации."
    }
  },
  "skin": {
    "title": {
      "en": "Claude-like UI skin",
      "zh": "Claude 风格 UI 皮肤",
      "ja": "Claude-like UI skin",
      "de": "Claude-like UI skin",
      "es": "Claude-like UI skin",
      "fr": "Claude-like UI skin",
      "pt": "Claude-like UI skin",
      "ru": "Claude-like UI skin"
    },
    "description": {
      "en": "A warm claude.ai-inspired palette, typography, and lightly restyled chat surfaces for DSH. Non-destructive: disabling the plugin restores the original theme.",
      "zh": "为 DSH 提供暖米白纸面、珊瑚橙强调色和 Claude 风格字体的轻量视觉皮肤。不修改布局；禁用插件即可恢复原样。",
      "ja": "A warm claude.ai-inspired palette, typography, and lightly restyled chat surfaces for DSH. Non-destructive: disabling the plugin restores the original theme.",
      "de": "A warm claude.ai-inspired palette, typography, and lightly restyled chat surfaces for DSH. Non-destructive: disabling the plugin restores the original theme.",
      "es": "A warm claude.ai-inspired palette, typography, and lightly restyled chat surfaces for DSH. Non-destructive: disabling the plugin restores the original theme.",
      "fr": "A warm claude.ai-inspired palette, typography, and lightly restyled chat surfaces for DSH. Non-destructive: disabling the plugin restores the original theme.",
      "pt": "A warm claude.ai-inspired palette, typography, and lightly restyled chat surfaces for DSH. Non-destructive: disabling the plugin restores the original theme.",
      "ru": "A warm claude.ai-inspired palette, typography, and lightly restyled chat surfaces for DSH. Non-destructive: disabling the plugin restores the original theme."
    }
  },
  "brand": {
    "title": {
      "en": "Sidebar brand",
      "zh": "侧栏品牌",
      "ja": "サイドバーのブランド",
      "de": "Seitenleistenmarke",
      "es": "Marca de la barra lateral",
      "fr": "Marque de la barre latérale",
      "pt": "Marca da barra lateral",
      "ru": "Бренд боковой панели"
    },
    "description": {
      "en": "Replaces or hides the sidebar brand while preserving the sidebar toggle.",
      "zh": "用图片替换侧栏品牌，或将其隐藏，同时保留侧栏开关。",
      "ja": "サイドバーの開閉ボタンを残したまま、ブランドを置き換えるか非表示にします。",
      "de": "Ersetzt oder verbirgt die Marke und behält den Schalter der Seitenleiste bei.",
      "es": "Sustituye u oculta la marca sin quitar el control de la barra lateral.",
      "fr": "Remplace ou masque la marque sans supprimer le bouton de la barre latérale.",
      "pt": "Substitui ou oculta a marca sem remover o botão da barra lateral.",
      "ru": "Заменяет или скрывает бренд, сохраняя кнопку боковой панели."
    }
  },
  "aggressive": {
    "title": {
      "en": "Aggressive sidebar",
      "zh": "激进侧边栏",
      "ja": "アグレッシブサイドバー",
      "de": "Aggressive Seitenleiste",
      "es": "Barra lateral agresiva",
      "fr": "Barre latérale agressive",
      "pt": "Barra lateral agressiva",
      "ru": "Агрессивная боковая панель"
    },
    "description": {
      "en": "In wide windows, the right sidebar opens up to the left sidebar by default. You can switch to fullscreen in the plugin details.",
      "zh": "窗口较宽时，右侧栏默认展开到左边栏的右缘。可在插件详情里切换为全屏。",
      "ja": "幅の広いウィンドウでは、右サイドバーが既定で左サイドバーまで広がります。プラグインの詳細から全画面表示に切り替えられます。",
      "de": "In breiten Fenstern reicht die rechte Seitenleiste standardmäßig bis zur linken Seitenleiste. In den Plugin-Details kannst du auf Vollbild umschalten.",
      "es": "En ventanas amplias, la barra lateral derecha se extiende por defecto hasta la barra izquierda. Puedes cambiar a pantalla completa en los detalles del complemento.",
      "fr": "Dans une fenêtre large, la barre latérale droite s’étend par défaut jusqu’à la barre de gauche. Le mode plein écran est disponible dans les détails de l’extension.",
      "pt": "Em janelas largas, a barra lateral direita se expande até a barra esquerda por padrão. Você pode mudar para tela cheia nos detalhes do plugin.",
      "ru": "В широком окне правая боковая панель по умолчанию раскрывается до левой панели. В сведениях о плагине доступен полноэкранный режим."
    }
  },
  "swap": {
    "title": {
      "en": "Flipped sidebars",
      "zh": "倒反天罡",
      "ja": "あべこべサイドバー",
      "de": "Verkehrte Seitenleisten",
      "es": "Barras invertidas",
      "fr": "Barres inversées",
      "pt": "Barras trocadas",
      "ru": "Шиворот-навыворот"
    },
    "description": {
      "en": "Swaps the default left and right sidebar shortcuts when both still use their defaults. The swap is saved in Keyboard shortcuts.",
      "zh": "左右侧栏均使用默认快捷键时，自动交换二者的键位。交换结果保存在「键盘快捷键」中。",
      "ja": "左右のサイドバーがどちらも既定のショートカットのままの場合、2つのキー割り当てを入れ替えます。変更はキーボードショートカットに保存されます。",
      "de": "Vertauscht die Standardtastenkürzel der linken und rechten Seitenleiste, wenn beide noch die Standardbelegung nutzen. Die Änderung wird in den Tastenkürzeln gespeichert.",
      "es": "Intercambia los atajos predeterminados de las barras laterales izquierda y derecha cuando ambas conservan sus valores de fábrica. El cambio se guarda en los atajos de teclado.",
      "fr": "Inverse les raccourcis par défaut des barres latérales gauche et droite lorsqu’elles utilisent encore leurs réglages d’origine. Le changement est enregistré dans les raccourcis clavier.",
      "pt": "Troca os atalhos padrão das barras laterais esquerda e direita quando ambas ainda usam os padrões. A alteração é salva nos atalhos de teclado.",
      "ru": "Меняет местами стандартные сочетания клавиш левой и правой боковых панелей, если обе ещё используют значения по умолчанию. Изменение сохраняется в настройках сочетаний клавиш."
    }
  },
  "clock": {
    "title": {
      "en": "Peak clock",
      "zh": "峰谷时钟",
      "ja": "ピーク時間帯時計",
      "de": "Tarifzeit-Uhr",
      "es": "Reloj de tarifas",
      "fr": "Horloge tarifaire",
      "pt": "Relógio tarifário",
      "ru": "Часы тарифных периодов"
    },
    "description": {
      "en": "Shows DeepSeek peak, off-peak, and holiday hours above the sidebar account row as a 12-hour timeline or a compact text countdown.",
      "zh": "在侧栏账号上方显示 DeepSeek 的峰时、谷时与节假日，默认以 12 小时时间线呈现，也可切换为文字倒计时。",
      "ja": "サイドバーのアカウント欄の上に DeepSeek のピーク・オフピーク・祝日を表示します。既定は12時間タイムラインで、テキスト表示にも切り替えられます。",
      "de": "Zeigt Spitzenzeiten, Nebenzeiten und Feiertage von DeepSeek über dem Konto als 12-Stunden-Zeitachse oder kompakten Text-Countdown an.",
      "es": "Muestra sobre la cuenta las horas punta, valle y festivas de DeepSeek como línea temporal de 12 horas o cuenta atrás de texto.",
      "fr": "Affiche au-dessus du compte les heures pleines, creuses et fériées de DeepSeek en frise sur 12 heures ou en compte à rebours texte.",
      "pt": "Mostra acima da conta os horários de pico, fora de pico e feriados da DeepSeek como linha temporal de 12 horas ou contagem em texto.",
      "ru": "Показывает над строкой аккаунта пиковые, непиковые и праздничные часы DeepSeek в виде 12-часовой шкалы или текстового отсчёта."
    }
  },
  "hideAccount": {
    "title": {
      "en": "Hide sidebar account card",
      "zh": "隐藏侧栏账号卡片",
      "ja": "サイドバーのアカウントカードを隠す",
      "de": "Kontokarte aus der Seitenleiste ausblenden",
      "es": "Ocultar la tarjeta de cuenta de la barra lateral",
      "fr": "Masquer la carte de compte dans la barre latérale",
      "pt": "Ocultar o cartão da conta na barra lateral",
      "ru": "Скрыть карточку аккаунта на боковой панели"
    },
    "description": {
      "en": "Moves the More or account menu and any desktop update from the sidebar to this plugin’s settings.",
      "zh": "将侧栏底部的「更多」或账号菜单和可用的「新版本」入口移到本插件设置。",
      "ja": "サイドバー下部の「その他」またはアカウントメニューと、利用可能な更新のボタンをこのプラグインの設定に移します。",
      "de": "Verschiebt das Menü „Mehr“ bzw. das Kontomenü und verfügbare Updates aus der Seitenleiste in die Einstellungen dieses Plugins.",
      "es": "Mueve el menú «Más» o el de la cuenta y las actualizaciones disponibles de la barra lateral a la configuración de este complemento.",
      "fr": "Déplace le menu « Plus » ou le menu du compte et les mises à jour disponibles de la barre latérale vers les paramètres de cette extension.",
      "pt": "Move o menu “Mais” ou o menu da conta e as atualizações disponíveis da barra lateral para as configurações deste plugin.",
      "ru": "Переносит меню «Ещё» или меню аккаунта и кнопку доступного обновления с боковой панели в настройки этого плагина."
    }
  },
  "quiet": {
    "title": {
      "en": "Quiet context menu",
      "zh": "安静右键菜单",
      "ja": "静かなコンテキストメニュー",
      "de": "Ruhiges Kontextmenü",
      "es": "Menú contextual discreto",
      "fr": "Menu contextuel discret",
      "pt": "Menu de contexto discreto",
      "ru": "Тихое контекстное меню"
    },
    "description": {
      "en": "Suppresses accidental single-item Copy menus on right-click while keeping native Copy on selected text, input edit menus, and DSH menus.",
      "zh": "避免在按钮、空白处或未划选的正文上右键误弹系统 Copy 菜单，同时保留手动划选后的右键复制、输入框编辑菜单与内置菜单。",
      "ja": "テキスト未選択時の右クリックで Copy のみのシステムメニューが誤表示されるのを防ぎ、選択テキストのコピー、入力欄メニュー、DSH メニューは維持します。",
      "de": "Unterdrückt versehentliche native Copy-Kontextmenüs ohne Textauswahl und erhält das Kopieren markierter Texte, Eingabemenüs und DSH-Menüs.",
      "es": "Evita que aparezca el menú nativo de solo Copy al hacer clic derecho sin selección y conserva Copy en texto seleccionado, menús de edición y menús de DSH.",
      "fr": "Empêche l’apparition accidentelle du menu natif Copy sans sélection tout en conservant Copy sur le texte sélectionné, les menus de saisie et les menus DSH.",
      "pt": "Evita o menu nativo apenas com Copy ao clicar com o botão direito sem seleção, mantendo Copy no texto selecionado, menus de edição e menus do DSH.",
      "ru": "Подавляет случайное системное меню с единственным пунктом Copy при правом клике без выделения, сохраняя Copy для выделенного текста, меню ввода и меню DSH."
    }
  },
  "panel": {
    "title": {
      "en": "Plugins panel shortcut",
      "zh": "插件面板快捷键",
      "ja": "プラグインパネルの切り替え",
      "de": "Tastenkürzel für den Plugin-Bereich",
      "es": "Atajo del panel de complementos",
      "fr": "Raccourci du panneau des extensions",
      "pt": "Atalho do painel de plugins",
      "ru": "Сочетание клавиш для панели плагинов"
    },
    "description": {
      "en": "Mod+Shift+, switches to the Plugins panel, and the next press returns to the page you left. A press while a dialog is open does nothing. Mod is Command on macOS and Control on Windows and Linux; rebind it in Settings > Shortcuts.",
      "zh": "Mod+Shift+, 切换到插件面板，再按一次回到离开的页面；弹窗打开时不生效。Mod 在 macOS 上是 Command，在 Windows 与 Linux 上是 Ctrl，可在设置 > 快捷键中改键。",
      "ja": "Mod+Shift+, でプラグインパネルに切り替え、もう一度押すと元のページに戻ります。ダイアログが開いているときは動作しません。Mod は macOS では Command、Windows と Linux では Ctrl です。キーはショートカット設定で変更できます。",
      "de": "Mod+Shift+, öffnet den Plugin-Bereich; der nächste Tastendruck führt zurück zur vorherigen Seite. Bei einem offenen Dialog passiert nichts. Mod ist auf macOS Command und unter Windows und Linux Strg; die Tastenkombination lässt sich in den Tastenkürzel-Einstellungen ändern.",
      "es": "Mod+Shift+, abre el panel de complementos y la siguiente pulsación vuelve a la página anterior. Con un diálogo abierto no hace nada. Mod es Command en macOS y Control en Windows y Linux; se puede cambiar en los ajustes de atajos.",
      "fr": "Mod+Shift+, ouvre le panneau des extensions et l’appui suivant revient à la page précédente. Avec une boîte de dialogue ouverte, rien ne se passe. Mod correspond à Command sur macOS et à Control sous Windows et Linux ; le raccourci se modifie dans les réglages des raccourcis.",
      "pt": "Mod+Shift+, abre o painel de plugins e um novo toque volta à página anterior. Com uma caixa de diálogo aberta, nada acontece. Mod é Command no macOS e Control no Windows e Linux; o atalho pode ser alterado nas configurações de atalhos.",
      "ru": "Mod+Shift+, открывает панель плагинов, а повторное нажатие возвращает на предыдущую страницу. При открытом диалоге сочетание не срабатывает. Mod — это Command в macOS и Ctrl в Windows и Linux; сочетание меняется в настройках сочетаний клавиш."
    }
  },
  "entry": {
    "title": {
      "en": "Plugins landing page",
      "zh": "插件页入口管理",
      "ja": "プラグインの開始タブ",
      "de": "Starttab für Plugins",
      "es": "Pestaña inicial de complementos",
      "fr": "Onglet d’accueil des extensions",
      "pt": "Aba inicial de plugins",
      "ru": "Стартовая вкладка плагинов"
    },
    "description": {
      "en": "Choose which tab opens from the Plugins button in the sidebar.",
      "zh": "选择点击侧栏「插件」时打开的页签。",
      "ja": "サイドバーの「プラグイン」から開くタブを選べます。",
      "de": "Wählt den Tab, der sich über „Plugins“ in der Seitenleiste öffnet.",
      "es": "Elige qué pestaña se abre al pulsar Complementos en la barra lateral.",
      "fr": "Choisissez l’onglet ouvert par le bouton Extensions dans la barre latérale.",
      "pt": "Escolha a aba que abre ao clicar em Plugins na barra lateral.",
      "ru": "Выберите вкладку, которая открывается кнопкой «Плагины» в боковой панели."
    }
  },
  "tabOrder": {
    "title": {
      "en": "Plugin tab order",
      "zh": "插件页签排序",
      "ja": "プラグインのタブ順序",
      "de": "Reihenfolge der Plugin-Tabs",
      "es": "Orden de las pestañas de plugins",
      "fr": "Ordre des onglets de plugins",
      "pt": "Ordem das abas de plugins",
      "ru": "Порядок вкладок на странице плагинов"
    },
    "description": {
      "en": "Drag rows in the settings to reorder the tabs on the Plugins page and choose where new tabs appear.",
      "zh": "在设置列表中拖动各行，调整插件页的页签顺序，指定新页签出现的位置。",
      "ja": "設定の行をドラッグしてプラグインページのタブを並べ替え、新しいタブの挿入位置を指定できます。",
      "de": "Verschieben Sie die Zeilen in den Einstellungen, um die Tabs der Plugin-Seite anzuordnen und den Platz für neue Tabs festzulegen.",
      "es": "Arrastra las filas en los ajustes para ordenar las pestañas de la página de plugins y elegir dónde aparecen las nuevas.",
      "fr": "Faites glisser les lignes dans les réglages pour réorganiser les onglets de la page des plugins et choisir où apparaissent les nouveaux.",
      "pt": "Arraste as linhas nas configurações para ordenar as abas da página de plugins e escolher onde as novas abas aparecem.",
      "ru": "Перетаскивайте строки в настройках, чтобы упорядочить вкладки на странице плагинов и выбрать место для новых."
    }
  },
  "pluginSearch": {
    "title": {
      "en": "Plugin search",
      "zh": "插件搜索",
      "ja": "プラグイン検索",
      "de": "Plugin-Suche",
      "es": "Búsqueda de plugins",
      "fr": "Recherche de plugins",
      "pt": "Pesquisa de plugins",
      "ru": "Поиск плагинов"
    },
    "description": {
      "en": "Find plugins and bundle members by name, ID or description in Plugins → Search.",
      "zh": "在「插件 → 搜索」中按名称、标识或描述查找插件和包内成员。",
      "ja": "「プラグイン → 検索」で名前、ID、説明からプラグインやパッケージ内のメンバーを探せます。",
      "de": "Unter Plugins → Suche finden Sie Plugins und Paketmitglieder nach Name, ID oder Beschreibung.",
      "es": "Busca plugins y componentes por nombre, ID o descripción en Plugins → Buscar.",
      "fr": "Dans Plugins → Recherche, trouvez des plugins et leurs composants par nom, identifiant ou description.",
      "pt": "Encontre plugins e componentes por nome, ID ou descrição em Plugins → Pesquisar.",
      "ru": "В разделе «Плагины → Поиск» ищите плагины и компоненты пакетов по названию, идентификатору или описанию."
    }
  },
  "audit": {
    "title": {
      "en": "Plugin security audit",
      "zh": "插件安全审计",
      "ja": "プラグインのセキュリティ監査",
      "de": "Sicherheitsprüfung für Plugins",
      "es": "Auditoría de seguridad de plugins",
      "fr": "Audit de sécurité des extensions",
      "pt": "Auditoria de segurança de plugins",
      "ru": "Аудит безопасности плагинов"
    },
    "description": {
      "en": "Drafts a code security review before a plugin update.",
      "zh": "在更新插件前预填代码安全审计草稿。",
      "ja": "プラグインの更新前にコードのセキュリティ監査用の下書きを作成します。",
      "de": "Erstellt vor einem Plugin-Update einen Entwurf für die Sicherheitsprüfung des Codes.",
      "es": "Prepara un borrador para auditar la seguridad del código antes de actualizar un plugin.",
      "fr": "Prépare un brouillon pour auditer la sécurité du code avant la mise à jour d’une extension.",
      "pt": "Prepara um rascunho para revisar a segurança do código antes de atualizar um plugin.",
      "ru": "Готовит черновик для проверки безопасности кода перед обновлением плагина."
    }
  },
  "swipe": {
    "title": {
      "en": "Swipe back",
      "zh": "侧滑返回",
      "ja": "スワイプで戻る",
      "de": "Zurückwischen",
      "es": "Deslizar para volver",
      "fr": "Balayer pour revenir",
      "pt": "Deslizar para voltar",
      "ru": "Смахивание назад"
    },
    "description": {
      "en": "On the phone Web UI, swipe right from the left edge to go back or, at the conversation, open the session list.",
      "zh": "在手机版 Web 界面从左边缘向右滑，优先返回。没有可返回的面板时打开会话列表。",
      "ja": "スマートフォン向けのWeb画面で左端から右にスワイプすると、戻る操作が行われます。戻る先がなければセッション一覧を開きます。",
      "de": "Wische in der Weboberfläche auf dem Smartphone vom linken Rand nach rechts, um zurückzugehen oder, falls das nicht möglich ist, die Sitzungsliste zu öffnen.",
      "es": "En la interfaz web del teléfono, desliza hacia la derecha desde el borde izquierdo para volver o, si no hay adónde volver, abrir la lista de sesiones.",
      "fr": "Sur l’interface web pour téléphone, balayez vers la droite depuis le bord gauche pour revenir en arrière ou, à défaut, ouvrir la liste des sessions.",
      "pt": "Na interface web do celular, deslize para a direita a partir da borda esquerda para voltar ou, se não houver para onde voltar, abrir a lista de sessões.",
      "ru": "В веб-интерфейсе на телефоне смахните вправо от левого края, чтобы вернуться назад или открыть список сеансов, если возвращаться некуда."
    }
  },
  "clearance": {
    "title": {
      "en": "iOS top clearance",
      "zh": "iOS 顶部留白",
      "ja": "iOSの上部余白",
      "de": "Oberer Abstand unter iOS",
      "es": "Margen superior en iOS",
      "fr": "Marge supérieure sur iOS",
      "pt": "Margem superior no iOS",
      "ru": "Верхний отступ в iOS"
    },
    "description": {
      "en": "Moves the DSH header below the blurred top edge in the iOS Home Screen app at phone widths.",
      "zh": "在以手机宽度运行的 iOS 主屏幕应用中，将 DSH 标题栏移到顶部模糊带下方。",
      "ja": "iOSのホーム画面から開いたアプリがスマートフォン幅で表示されるとき、DSHのヘッダーを上端のぼかし領域より下に移動します。",
      "de": "Verschiebt die DSH-Kopfzeile bei Smartphone-Breite unter den unscharfen oberen Rand der iOS-Home-Bildschirm-App.",
      "es": "Desplaza el encabezado de DSH por debajo de la franja superior desenfocada en la app de la pantalla de inicio de iOS, cuando se muestra con un ancho de teléfono.",
      "fr": "Décale l’en-tête de DSH sous la zone floue supérieure de l’app de l’écran d’accueil d’iOS lorsque la fenêtre a la largeur d’un téléphone.",
      "pt": "Move o cabeçalho do DSH para baixo da faixa desfocada no topo do app da tela de início do iOS quando a janela tem largura de celular.",
      "ru": "На экране шириной с телефон сдвигает заголовок DSH ниже размытой полосы вверху приложения, запущенного с экрана «Домой» в iOS."
    }
  },
  "mobileFocus": {
    "title": {
      "en": "Tap to focus",
      "zh": "点按输入框再聚焦",
      "ja": "タップで入力開始",
      "de": "Zum Schreiben tippen",
      "es": "Tocar para escribir",
      "fr": "Toucher pour écrire",
      "pt": "Toque para digitar",
      "ru": "Ввод по касанию"
    },
    "description": {
      "en": "Keep the message field unfocused when opening or switching sessions on any device. Tap or click to type.",
      "zh": "打开或切换会话时，输入框不会自动聚焦。点按即可输入，手机和电脑均生效。",
      "ja": "どの端末でもセッションを開いたり切り替えたりしたときに入力欄にフォーカスしません。タップまたはクリックで入力できます。",
      "de": "Beim Öffnen oder Wechseln einer Sitzung bleibt das Eingabefeld auf allen Geräten ohne Fokus. Zum Schreiben tippen oder klicken.",
      "es": "Al abrir o cambiar de sesión en cualquier dispositivo, el campo de mensaje no recibe el foco. Toca o haz clic para escribir.",
      "fr": "Sur tous les appareils, le champ de saisie ne prend pas le focus à l’ouverture ou au changement de session. Touchez-le ou cliquez dessus pour écrire.",
      "pt": "Ao abrir ou trocar de sessão em qualquer dispositivo, o campo de mensagem não recebe o foco. Toque ou clique para digitar.",
      "ru": "На всех устройствах при открытии или смене сессии фокус не переходит в поле сообщения. Нажмите на поле для ввода."
    }
  },
  "qwen": {
    "title": {
      "en": "Voice input (Qwen3-ASR)",
      "zh": "语音输入（Qwen3-ASR）",
      "ja": "音声入力（Qwen3-ASR）",
      "de": "Spracheingabe (Qwen3-ASR)",
      "es": "Entrada de voz (Qwen3-ASR)",
      "fr": "Saisie vocale (Qwen3-ASR)",
      "pt": "Entrada de voz (Qwen3-ASR)",
      "ru": "Голосовой ввод (Qwen3-ASR)"
    },
    "description": {
      "en": "Download and switch speech models to transcribe recordings locally on macOS, Windows and Linux.",
      "zh": "按需下载和切换语音模型，在 macOS、Windows 和 Linux 上本地转写录音。",
      "ja": "macOS、Windows、Linux で音声認識モデルをダウンロードして切り替え、録音をローカルで文字起こしできます。",
      "de": "Modelle für die lokale Spracherkennung unter macOS, Windows und Linux herunterladen und wechseln.",
      "es": "Descarga y elige modelos de voz para transcribir grabaciones de forma local en macOS, Windows y Linux.",
      "fr": "Téléchargez et choisissez des modèles pour transcrire vos enregistrements en local sous macOS, Windows et Linux.",
      "pt": "Baixe e escolha modelos de voz para transcrever gravações localmente no macOS, Windows e Linux.",
      "ru": "Скачивайте и выбирайте модели для локального распознавания речи в macOS, Windows и Linux."
    }
  },
  "dictation": {
    "title": {
      "en": "Dictation refinement",
      "zh": "口述润色",
      "ja": "口述の推敲",
      "de": "Diktat überarbeiten",
      "es": "Revisión del dictado",
      "fr": "Révision de la dictée",
      "pt": "Revisão do ditado",
      "ru": "Правка диктовки"
    },
    "description": {
      "en": "Refine dictation manually or automatically with a local model or a model from DSH.",
      "zh": "选用本机或 DSH 模型，手动或自动润色听写，随时对照原话。",
      "ja": "ローカルモデルまたは DSH のモデルで音声入力を手動または自動で推敲します。",
      "de": "Überarbeite Diktate manuell oder automatisch mit einem lokalen Modell oder einem DSH-Modell.",
      "es": "Revisa el dictado a mano o automáticamente con un modelo local o de DSH.",
      "fr": "Révisez vos dictées à la demande ou automatiquement avec un modèle local ou un modèle DSH.",
      "pt": "Revise o ditado manual ou automaticamente com um modelo local ou do DSH.",
      "ru": "Редактируйте диктовку вручную или автоматически с помощью локальной модели или модели DSH."
    }
  },
  "glossary": {
    "title": {
      "en": "Draft glossary",
      "zh": "草稿术语校对",
      "ja": "下書きの用語チェック",
      "de": "Begriffe im Entwurf",
      "es": "Glosario de borradores",
      "fr": "Glossaire du brouillon",
      "pt": "Glossário de rascunhos",
      "ru": "Термины в черновике"
    },
    "description": {
      "en": "Check terms locally as you type, paste or dictate and choose which suggestions to apply.",
      "zh": "本地检查键入、粘贴或听写的术语，确认后才修改草稿。",
      "ja": "入力、貼り付け、音声入力した用語を端末内で確認し、選んだ修正だけを適用します。",
      "de": "Prüft getippte, eingefügte und diktierte Begriffe lokal und übernimmt nur bestätigte Änderungen.",
      "es": "Revisa localmente los términos escritos, pegados o dictados y elige qué correcciones aplicar.",
      "fr": "Vérifiez localement les termes saisis, collés ou dictés et choisissez les corrections à appliquer.",
      "pt": "Verifique localmente termos digitados, colados ou ditados e escolha as correções a aplicar.",
      "ru": "Проверяйте введённые, вставленные и продиктованные термины локально и выбирайте исправления."
    }
  },
  "localModels": {
    "title": {
      "en": "Local Instruct Models",
      "zh": "本地指令模型",
      "ja": "ローカル指示追従モデル",
      "de": "Lokale Instruct-Modelle",
      "es": "Modelos locales de seguimiento de instrucciones",
      "fr": "Modèles locaux de suivi d’instructions",
      "pt": "Modelos locais de seguimento de instruções",
      "ru": "Локальные модели для выполнения инструкций"
    },
    "description": {
      "en": "Download small models from Hugging Face for offline use exclusively with Dictation refinement.",
      "zh": "从 Hugging Face 下载小模型，专供「口述润色」在本地处理听写文本。",
      "ja": "「口述の推敲」専用の小型モデルを Hugging Face からダウンロードし、ローカルで使えます。",
      "de": "Kleine Modelle von Hugging Face herunterladen und lokal ausschließlich für „Diktat überarbeiten“ verwenden.",
      "es": "Descarga de Hugging Face modelos pequeños de uso local exclusivo para la revisión del dictado.",
      "fr": "Téléchargez depuis Hugging Face de petits modèles locaux réservés à la révision de la dictée.",
      "pt": "Baixe do Hugging Face modelos pequenos para uso local exclusivo na revisão do ditado.",
      "ru": "Скачайте с Hugging Face небольшие локальные модели, предназначенные только для правки диктовки."
    }
  }
}
