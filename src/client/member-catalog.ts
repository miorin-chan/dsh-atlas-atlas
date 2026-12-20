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
      "en": "Persistent unread",
      "zh": "持久未读会话",
      "ja": "未読セッション保持",
      "de": "Dauerhaft ungelesen",
      "es": "No leídos persistentes",
      "fr": "Non lus persistants",
      "pt": "Não lidas persistentes",
      "ru": "Устойчивые непрочитанные"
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
  }
}
