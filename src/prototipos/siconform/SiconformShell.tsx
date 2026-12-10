import brasaoMt from "../../assets/img/brasao-mt.svg";
import logoSiconform from "./logo-siconform-transparente.png";
import { BreadcrumbSeplag } from "@componentes/Breadcrumb";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import type { Area } from "./model";
import "./navigation.css";

type Item = { label: string; icon?: string; to?: string; badge?: ReactNode };
interface Props {
  children: ReactNode;
  nomeSistema: string;
  hideAppSwitcher?: boolean;
  nomeApresentacao: string;
  avatarSrc: string;
  ambienteSistema?: string;
  menuItems: Item[];
  topbarNotificationControl?: ReactNode;
  topbarContextControl?: ReactNode;
  area: Area;
}
const pages: Record<string, string> = {
  perfil: "Meu perfil",
  seguranca: "Segurança e senha",
  preferencias: "Preferências de notificação",
};
const preferenceLabels = [
  "Minha solicitação for movimentada",
  "Houver solicitação pendente na minha área",
  "For solicitado complemento",
  "Uma solicitação for encaminhada para minha área",
  "Houver novo comunicado informativo",
];
export function SiconformShell(props: Props) {
  const profileKey = `siconform.profile:${props.nomeApresentacao.trim().toLocaleLowerCase("pt-BR")}`;
  const [profile, setProfile] = useState<ProfileData>(() => {
    try {
      const value = JSON.parse(localStorage.getItem(profileKey) ?? "null");
      if (
        value &&
        typeof value.email === "string" &&
        typeof value.phone === "string" &&
        typeof value.photo === "string"
      )
        return {
          email: value.email,
          phone: value.phone,
          photo: /^data:image\/(png|jpeg|webp);base64,/.test(value.photo)
            ? value.photo
            : "",
        };
    } catch {
      /* Usar perfil inicial quando não houver dados locais. */
    }
    return { email: "", phone: "", photo: "" };
  });
  const [params, setParams] = useSearchParams();
  const account = params.get("conta") ?? "";
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [help, setHelp] = useState(false);
  const [search, setSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setMenu(false);
    setMobile(false);
  }, [location]);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        setHelp(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const openAccount = (page: string) => {
    setParams({ conta: page });
    setMenu(false);
  };
  return (
    <div
      className={`sc-shell ${collapsed ? "sc-shell-collapsed" : ""} ${mobile ? "sc-shell-mobile" : ""}`}
    >
      <header className="sc-global-header">
        <Link
          to="/prototipos/siconform/inicio"
          className="sc-system-name"
          aria-label="SICONFORME"
        >
          <span className="sc-system-logo">
            <img src={logoSiconform} alt="" />
          </span>
          <span className="sc-system-title">SICONFORME</span>
        </Link>
        <button
          className="sc-header-icon"
          aria-label="Alternar menu"
          aria-expanded={!collapsed}
          onClick={() => {
            setCollapsed(!collapsed);
            setMobile(!mobile);
          }}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M8 3v18" />
            <path d={collapsed ? "m12 8 4 4-4 4" : "m16 8-4 4 4 4"} />
          </svg>
        </button>
        <div className="sc-global-search">
          <i className="pi pi-search" aria-hidden="true" />
          <input
            aria-label="Buscar funcionalidade"
            placeholder="Buscar funcionalidade..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <div className="sc-search-results">
              {props.menuItems
                .filter((item) =>
                  item.label
                    .toLocaleLowerCase("pt-BR")
                    .includes(search.toLocaleLowerCase("pt-BR")),
                )
                .map((item) => (
                  <Link
                    key={item.label}
                    to={item.to ?? "#"}
                    onClick={() => setSearch("")}
                  >
                    {item.label}
                  </Link>
                ))}
              {!props.menuItems.some((item) =>
                item.label.toLowerCase().includes(search.toLowerCase()),
              ) && <p>Nenhuma funcionalidade encontrada.</p>}
            </div>
          )}
        </div>
        <div className="sc-header-right">
          {props.topbarContextControl}
          {props.topbarNotificationControl}
          <button
            className="sc-header-icon"
            aria-label="Ajuda"
            onClick={() => setHelp(true)}
          >
            <i className="pi pi-question-circle" />
          </button>
          <div className="sc-account" ref={menuRef}>
            <button
              className="sc-account-trigger"
              aria-expanded={menu}
              aria-controls="sc-account-dropdown"
              onClick={() => setMenu(!menu)}
            >
              <img src={profile.photo || props.avatarSrc} alt="" />
              <span>{props.nomeApresentacao}</span>
              <i className="pi pi-chevron-down" />
            </button>
            {menu && (
              <div id="sc-account-dropdown" className="sc-account-dropdown">
                <div className="sc-account-summary">
                  <img src={profile.photo || props.avatarSrc} alt="" />
                  <strong>{props.nomeApresentacao}</strong>
                  <span>{props.area}</span>
                  <small>
                    {profile.email || "E-mail institucional não informado"}
                  </small>
                </div>
                {Object.entries(pages).map(([key, label], index) => (
                  <button key={key} onClick={() => openAccount(key)}>
                    <i
                      className={`pi ${["pi-user", "pi-shield", "pi-bell"][index]}`}
                    />
                    {label}
                  </button>
                ))}
                <button
                  className="sc-account-exit"
                  onClick={() => {
                    setMenu(false);
                    navigate("/prototipos/siconform/login", { replace: true });
                  }}
                >
                  <i className="pi pi-sign-out" />
                  Sair
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <aside
        className="sc-global-sidebar"
        aria-label="Menu principal do SICONFORME"
      >
        <nav>
          {props.menuItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to ?? "#"}
              end
              onClick={() => setMobile(false)}
            >
              <i className={item.icon} aria-hidden="true" />
              <span>{item.label}</span>
              {item.badge}
            </NavLink>
          ))}
        </nav>
        <footer>
          <button onClick={() => setHelp(true)}>
            <i className="pi pi-question-circle" />
            <span>Ajuda</span>
          </button>
          <small>Versão do protótipo 0.0.18</small>
        </footer>
        <img
          className="sc-sidebar-watermark"
          src={brasaoMt}
          alt=""
          aria-hidden="true"
        />
      </aside>
      <div className="sc-shell-content">
        {pages[account] ? (
          <section className="sc-account-page">
            <div className="sc-account-breadcrumb">
              <BreadcrumbSeplag
                divided
                homeTo="/prototipos/siconform/inicio"
                items={[
                  { label: "SICONFORME", to: "/prototipos/siconform/inicio" },
                  { label: pages[account] },
                ]}
              />
            </div>
            <div className={account === "perfil" ? "sc-profile-page-heading" : undefined}>{account === "perfil" && <span className="sc-profile-heading-icon"><i className="pi pi-user" aria-hidden="true" /></span>}<div><h1>{pages[account]}</h1>{account === "perfil" && <p>Consulte suas informações de acesso e atuação no SICONFORME.</p>}</div></div>
            {account === "perfil" ? (
              <>
                
                <div className="sc-profile-layout">
                  <PersonalProfile
                    area={props.area}
                    onSecurity={() => openAccount("seguranca")}
                    name={props.nomeApresentacao}
                    fallbackPhoto={props.avatarSrc}
                    profile={profile}
                    save={(next) => {
                      localStorage.setItem(profileKey, JSON.stringify(next));
                      setProfile(next);
                    }}
                  />
                </div>
                <p className="sc-account-note">
                  Os dados exibidos são demonstrativos. A sincronização com o
                  cadastro institucional depende de integração.
                </p>
              </>
            ) : account === "seguranca" ? (
              <PasswordPage cancel={() => setParams({})} />
            ) : (
              <NotificationPreferences />
            )}
          </section>
        ) : (
          props.children
        )}
      </div>
      {help && (
        <div className="sc-help-backdrop" onClick={() => setHelp(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="sc-help-title"
            className="sc-help-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="sc-help-title">Central de ajuda</h2>
            <p>
              Selecione sua área de atuação no cabeçalho para trabalhar no
              contexto correto.
            </p>
            <ul>
              <li>
                Gestão de Solicitações: consulte, crie e acompanhe solicitações.
              </li>
              <li>
                Painel Gerencial: analise os indicadores e acesse solicitações
                filtradas.
              </li>
              <li>Notificações: acompanhe movimentações e pendências.</li>
              <li>
                Menu do usuário: consulte seu perfil, segurança e preferências.
              </li>
            </ul>
            <button autoFocus onClick={() => setHelp(false)}>
              Fechar
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
function InfoCard({ title, values }: { title: string; values: string[][] }) {
  return (
    <section className="sc-account-card">
      <h2>{title}</h2>
      <dl>
        {values.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
function PasswordPage({ cancel }: { cancel: () => void }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState([false, false, false]);
  const [success, setSuccess] = useState(false);
  const rules = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9\s]/.test(password),
  ];
  const strength = rules.filter(Boolean).length;
  const valid =
    Boolean(current) && rules.every(Boolean) && password === confirm;
  return (
    <>
      <p>Gerencie sua senha de acesso ao SICONFORME.</p>
      <p className="sc-account-note">
        Demonstração: nenhuma senha institucional será alterada.
      </p>
      {success && (
        <div className="sc-password-success" role="status">
          Simulação concluída: senha alterada com sucesso.
          <br />
          Em produção, utilize a nova senha no próximo acesso.
        </div>
      )}
      <div className="sc-account-columns">
        <form
          className="sc-account-card"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) {
              setSuccess(true);
              setCurrent("");
              setPassword("");
              setConfirm("");
            }
          }}
        >
          <h2>Alterar senha</h2>
          {["Senha atual", "Nova senha", "Confirmar nova senha"].map(
            (label, index) => (
              <label className="sc-password-field" key={label}>
                {label}
                <span>
                  <input
                    required
                    autoComplete={
                      index === 0 ? "current-password" : "new-password"
                    }
                    type={show[index] ? "text" : "password"}
                    value={[current, password, confirm][index]}
                    onChange={(e) =>
                      [setCurrent, setPassword, setConfirm][index](
                        e.target.value,
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label={`${show[index] ? "Ocultar" : "Mostrar"} ${label.toLowerCase()}`}
                    onClick={() =>
                      setShow(
                        show.map((value, i) => (i === index ? !value : value)),
                      )
                    }
                  >
                    <i
                      className={`pi ${show[index] ? "pi-eye-slash" : "pi-eye"}`}
                    />
                  </button>
                </span>
              </label>
            ),
          )}
          {confirm && confirm !== password && (
            <p role="alert">A confirmação deve ser igual à nova senha.</p>
          )}
          <div className="sc-password-actions">
            <button type="button" onClick={cancel}>
              Cancelar
            </button>
            <button disabled={!valid} type="submit">
              Alterar senha
            </button>
          </div>
        </form>
        <section className="sc-account-card">
          <h2>Requisitos da senha</h2>
          <ul className="sc-password-rules">
            {[
              "Mínimo de 8 caracteres",
              "Uma letra maiúscula",
              "Uma letra minúscula",
              "Um número",
              "Um caractere especial",
            ].map((label, index) => (
              <li key={label} className={rules[index] ? "satisfied" : ""}>
                <i
                  className={`pi ${rules[index] ? "pi-check-circle" : "pi-circle"}`}
                />
                {label}
              </li>
            ))}
          </ul>
          <h3>Força da senha</h3>
          <div
            className={`sc-password-strength sc-strength-${strength < 3 ? "weak" : strength < 5 ? "medium" : "strong"}`}
            aria-label={`Força da senha: ${strength < 3 ? "Fraca" : strength < 5 ? "Média" : "Forte"}`}
          >
            {rules.map((_, index) => (
              <span key={index} className={index < strength ? "filled" : ""} />
            ))}
          </div>
          <p>{strength < 3 ? "Fraca" : strength < 5 ? "Média" : "Forte"}</p>
        </section>
      </div>
    </>
  );
}
function NotificationPreferences() {
  const [values, setValues] = useState<boolean[]>(() => {
    try {
      const stored = JSON.parse(
        localStorage.getItem("siconform.notification-preferences") ?? "null",
      );
      return Array.isArray(stored) &&
        stored.length === 5 &&
        stored.every((v) => typeof v === "boolean")
        ? stored
        : Array(5).fill(true);
    } catch {
      return Array(5).fill(true);
    }
  });
  const [message, setMessage] = useState("");
  return (
    <>
      <p>Escolha os eventos que deseja acompanhar neste navegador.</p>
      <section className="sc-account-card">
        <h2>Notificar quando:</h2>
        {preferenceLabels.map((label, index) => (
          <label className="sc-preference" key={label}>
            <input
              type="checkbox"
              checked={values[index]}
              onChange={(e) => {
                const next = values.map((v, i) =>
                  i === index ? e.target.checked : v,
                );
                setValues(next);
                try {
                  localStorage.setItem(
                    "siconform.notification-preferences",
                    JSON.stringify(next),
                  );
                  window.dispatchEvent(new Event("siconform-preferences"));
                  setMessage("Preferências salvas.");
                } catch {
                  setMessage(
                    "Não foi possível salvar as preferências neste navegador.",
                  );
                }
              }}
            />
            {label}
          </label>
        ))}
        <p role="status">{message}</p>
      </section>
    </>
  );
}

type ProfileData = { email: string; phone: string; photo: string };
function PersonalProfile({
  area,
  onSecurity,
  name,
  fallbackPhoto,
  profile,
  save,
}: {
  area: Area;
  onSecurity: () => void;
  name: string;
  fallbackPhoto: string;
  profile: ProfileData;
  save: (next: ProfileData) => void;
}) {
  const [draft, setDraft] = useState(profile);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="sc-personal-form sc-profile-grid"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage("");
        const digits = draft.phone.replace(/\D/g, "");
        if (digits && ![10, 11].includes(digits.length)) {
          setError("Informe um telefone com DDD e 10 ou 11 dígitos.");
          return;
        }
        try {
          save({
            ...draft,
            email: draft.email.trim(),
            phone: draft.phone.trim(),
          });
          setError("");
          setMessage("Perfil atualizado com sucesso.");
        } catch {
          setError(
            "Não foi possível salvar o perfil neste navegador. Tente uma imagem menor.",
          );
        }
      }}
    >
      <aside className="sc-account-card sc-profile-summary">
        <h2>
          <i className="pi pi-user" aria-hidden="true" /> Resumo do perfil
        </h2>
        <div className="sc-profile-photo">
          <img src={draft.photo || fallbackPhoto} alt="Foto de perfil" />
          <div>
            <label className="sc-profile-photo-label">
              Alterar foto
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={reading}
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  setError("");
                  setMessage("");
                  if (
                    !["image/png", "image/jpeg", "image/webp"].includes(
                      file.type,
                    ) ||
                    file.size > 2 * 1024 * 1024
                  ) {
                    setError(
                      "Escolha uma imagem PNG, JPG ou WEBP de até 2 MB.",
                    );
                    return;
                  }
                  setReading(true);
                  try {
                    const photo = await new Promise<string>(
                      (resolve, reject) => {
                        const reader = new FileReader();
                        reader.onerror = () => reject(Error());
                        reader.onload = () => resolve(String(reader.result));
                        reader.readAsDataURL(file);
                      },
                    );
                    await new Promise<void>((resolve, reject) => {
                      const image = new Image();
                      image.onload = () => resolve();
                      image.onerror = () => reject(Error());
                      image.src = photo;
                    });
                    setDraft((value) => ({ ...value, photo }));
                  } catch {
                    setError("Não foi possível abrir essa imagem.");
                  } finally {
                    setReading(false);
                  }
                }}
              />
            </label>
            <small>PNG, JPG ou WEBP, até 2 MB.</small>
          </div>
        </div>
        <dl className="sc-summary-data">
          <div>
            <dt>Nome</dt>
            <dd>{name}</dd>
          </div>
          <div>
            <dt>Usuário</dt>
            <dd>{name}</dd>
          </div>
          <div>
            <dt>Perfil de acesso</dt>
            <dd>
              <span>{area}</span>
            </dd>
          </div>
          <div>
            <dt>Área de atuação</dt>
            <dd>
              <span>{area}</span>
            </dd>
          </div>
        </dl>
      </aside>
      <section className="sc-account-card sc-profile-personal">
        <h2>
          <i className="pi pi-pencil" aria-hidden="true" /> Informações pessoais
        </h2>
        <div className="sc-profile-readonly"><label>Nome<input value={name} readOnly /></label><label>CPF<input value="***.***.***-**" readOnly /></label></div>
        <label>
          E-mail
          <input
            type="email"
            autoComplete="email"
            value={draft.email}
            onChange={(e) => setDraft({ ...draft, email: e.target.value })}
            placeholder="Informe seu e-mail"
          />
        </label>
        <label>
          Telefone
          <input
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            maxLength={20}
            value={draft.phone}
            onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
            placeholder="(65) 99999-9999"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {message && (
          <p role="status" className="sc-profile-saved">
            {message}
          </p>
        )}
        <div className="sc-password-actions">
          <button
            type="button"
            onClick={() => {
              setDraft(profile);
              setError("");
              setMessage("");
            }}
          >
            Cancelar
          </button>
          <button type="submit" disabled={reading}>
            Salvar alterações
          </button>
        </div>
      </section>
      <section className="sc-account-card sc-profile-access">
        <h2>
          <i className="pi pi-shield" aria-hidden="true" /> Informações de
          acesso
        </h2>
        <div className="sc-access-body">
          <dl>
            <div>
              <dt>Perfil de acesso</dt>
              <dd>{area}</dd>
            </div>
            <div>
              <dt>Órgão/Entidade</dt>
              <dd>Não informado</dd>
            </div>
            <div>
              <dt>Unidade</dt>
              <dd>Não informada</dd>
            </div>
            <div>
              <dt>Último acesso</dt>
              <dd>Não disponível no protótipo</dd>
            </div>
          </dl>
          <div className="sc-profile-security">
            <h3>
              <i className="pi pi-lock" aria-hidden="true" /> Segurança da conta
            </h3>
            <p>Altere sua senha de acesso ao SICONFORME a qualquer momento.</p>
            <button type="button" onClick={onSecurity}>
              <i className="pi pi-key" aria-hidden="true" /> Alterar senha
            </button>
          </div>
        </div>
      </section>
    </form>
  );
}
