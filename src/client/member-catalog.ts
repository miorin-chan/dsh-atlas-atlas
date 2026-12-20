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
  }
}
