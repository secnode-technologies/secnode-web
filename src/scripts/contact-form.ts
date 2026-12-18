import { loadTurnstile, type TurnstileApi } from "./turnstile";

type VerificationState = "idle" | "loading" | "ready" | "expired" | "error";

let mountedForm: HTMLFormElement | null = null;
let cleanup: (() => void) | undefined;

/**
 * Libera los recursos del formulario antes de que Astro
 * reemplace el contenido de la página.
 */
function destroyContactForm(): void {
  cleanup?.();

  cleanup = undefined;
  mountedForm = null;
}

/**
 * Inicializa la verificación de seguridad del formulario.
 * Evita inicializaciones duplicadas durante la navegación.
 */
function setupContactForm(): void {
  const form = document.querySelector<HTMLFormElement>("#contact-form");

  if (form === mountedForm) {
    return;
  }

  destroyContactForm();

  if (!form) {
    return;
  }

  const container = form.querySelector<HTMLElement>("#contact-turnstile");

  const tokenInput = form.querySelector<HTMLInputElement>(
    'input[name="turnstile_token"]',
  );

  const status = form.querySelector<HTMLElement>("#contact-turnstile-status");

  const errorElement = form.querySelector<HTMLElement>(
    "#contact-turnstile-error",
  );

  const submitButton = form.querySelector<HTMLButtonElement>("#contact-submit");

  const feedback = form.querySelector<HTMLElement>("#contact-feedback");

  const submitIdle = form.querySelector<HTMLElement>("#contact-submit-idle");

  const submitLoading = form.querySelector<HTMLElement>(
    "#contact-submit-loading",
  );

  const apiUrl = form.dataset.apiUrl?.trim();

  if (
    !container ||
    !tokenInput ||
    !status ||
    !errorElement ||
    !submitButton ||
    !feedback ||
    !submitIdle ||
    !submitLoading
  ) {
    console.error("La estructura del formulario de contacto está incompleta.");

    return;
  }

  mountedForm = form;

  let disposed = false;
  let api: TurnstileApi | undefined;
  let widgetId: string | undefined;
  let isSubmitting = false;

  /**
   * Representa la respuesta JSON de nuestra API Laravel.
   */
  interface ContactApiResponse {
    success?: boolean;
    message?: string;
    reference?: string;
    errors?: Record<string, string[]>;
  }

  /**
   * Presenta el resultado general de la solicitud.
   */
  function showFeedback(
    type: "success" | "error" | "warning",
    message: string,
  ): void {
    const styles = {
      success: [
        "bg-emerald-500/10",
        "border-emerald-500/30",
        "text-emerald-300",
      ],
      error: ["bg-red-500/10", "border-red-500/30", "text-red-300"],
      warning: ["bg-amber-500/10", "border-amber-500/30", "text-amber-300"],
    };

    feedback!.classList.remove(...Object.values(styles).flat(), "hidden");

    feedback!.classList.add(...styles[type]);
    feedback!.textContent = message;
  }

  /**
   * Elimina los mensajes de validaciones anteriores.
   */
  function clearFeedback(): void {
    feedback!.classList.add("hidden");
    feedback!.textContent = "";

    form!.querySelectorAll<HTMLElement>("[data-error]").forEach((element) => {
      element.textContent = "";
      element.classList.add("hidden");
    });

    form!.querySelectorAll('[aria-invalid="true"]').forEach((element) => {
      element.removeAttribute("aria-invalid");
    });
  }

  /**
   * Asocia los errores de Laravel con los campos
   * correspondientes del formulario.
   */
  function showValidationErrors(errors: Record<string, string[]>): void {
    for (const [field, messages] of Object.entries(errors)) {
      // El error del token se informa en el mensaje general,
      // ya que la verificación se renovará automáticamente.
      if (field === "turnstile_token") {
        continue;
      }

      form!.querySelectorAll<HTMLElement>("[data-error]").forEach((element) => {
        if (element.dataset.error === field) {
          element.textContent = messages[0] ?? "";
          element.classList.remove("hidden");
        }
      });

      form!.querySelectorAll<HTMLElement>("[name]").forEach((element) => {
        if (element.getAttribute("name") === field) {
          element.setAttribute("aria-invalid", "true");
        }
      });
    }
  }

  /**
   * Controla el estado visual del botón de envío.
   */
  function setSubmitting(value: boolean): void {
    isSubmitting = value;

    submitIdle!.classList.toggle("hidden", value);
    submitIdle!.classList.toggle("flex", !value);

    submitLoading!.classList.toggle("hidden", !value);
    submitLoading!.classList.toggle("flex", value);

    form!.setAttribute("aria-busy", String(value));

    submitButton!.disabled =
      value ||
      !apiUrl ||
      !tokenInput!.value ||
      form!.dataset.turnstileState !== "ready";
  }

  /**
   * Actualiza el estado visual e invalida los tokens
   * que ya no pueden utilizarse.
   */
  function setVerificationState(
    state: VerificationState,
    message: string,
    token = "",
  ): void {
    if (disposed) {
      return;
    }

    form!.dataset.turnstileState = state;

    tokenInput!.value = state === "ready" ? token : "";

    status!.textContent = state === "error" ? "" : message;

    status!.classList.toggle("text-emerald-400", state === "ready");

    status!.classList.toggle("text-slate-400", state !== "ready");

    status!.classList.toggle("hidden", state === "error");

    errorElement!.textContent = state === "error" ? message : "";

    errorElement!.classList.toggle("hidden", state !== "error");

    // Solo permite enviar cuando existe una verificación válida
    // y no hay otra solicitud en procesamiento.
    submitButton!.disabled =
      isSubmitting || state !== "ready" || !token || !apiUrl;
  }

  /**
   * Envía la solicitud a Laravel y procesa su respuesta.
   * Los datos se conservan cuando ocurre un error.
   */
  const submitContact = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();

    // Evita solicitudes simultáneas y verificaciones inválidas.
    if (disposed || isSubmitting || !apiUrl) {
      return;
    }

    if (!form!.reportValidity()) {
      return;
    }

    if (!tokenInput!.value || form!.dataset.turnstileState !== "ready") {
      showFeedback(
        "warning",
        "Completa la verificación de seguridad antes de enviar.",
      );

      return;
    }

    clearFeedback();

    const formData = new FormData(form!);

    // Construimos explícitamente los datos aceptados por Laravel.
    const payload = {
      name: String(formData.get("name") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim(),
      phone: String(formData.get("phone") ?? "").trim(),
      company: String(formData.get("company") ?? "").trim() || null,
      service: String(formData.get("service") ?? ""),
      message: String(formData.get("message") ?? "").trim(),
      turnstile_token: tokenInput!.value,
    };

    setSubmitting(true);

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        credentials: "omit",

        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },

        body: JSON.stringify(payload),
      });

      const result = (await response
        .json()
        .catch(() => null)) as ContactApiResponse | null;

      // No actualizar un formulario que Astro ya eliminó.
      if (disposed) {
        return;
      }

      // Solicitud almacenada correctamente.
      if (response.status === 201 && result?.success === true) {
        form!.reset();

        showFeedback(
          "success",
          "¡Solicitud recibida correctamente! Nuestro equipo se pondrá en contacto contigo a la brevedad.",
        );

        return;
      }

      // Errores de validación proporcionados por Laravel.
      if (response.status === 422) {
        showValidationErrors(result?.errors ?? {});

        showFeedback(
          "warning",
          result?.errors?.turnstile_token?.[0] ??
            "Revisa los campos indicados e inténtalo nuevamente.",
        );

        return;
      }

      // Protección contra solicitudes excesivas.
      if (response.status === 429) {
        showFeedback(
          "warning",
          "Has realizado demasiadas solicitudes. Espera unos minutos antes de volver a intentarlo.",
        );

        return;
      }

      // Indisponibilidad temporal de la verificación.
      if (response.status === 503) {
        showFeedback(
          "warning",
          "El servicio no está disponible temporalmente. Inténtalo nuevamente en unos minutos.",
        );

        return;
      }

      // Respuesta inesperada del servidor.
      showFeedback(
        "error",
        "No pudimos confirmar la recepción de tu solicitud. Verifica antes de volver a enviarla.",
      );
    } catch {
      if (!disposed) {
        showFeedback(
          "error",
          "No pudimos confirmar la recepción de tu solicitud debido a un problema de conexión. Tus datos se conservaron.",
        );
      }
    } finally {
      if (!disposed) {
        // El token anterior podría haber sido consumido.
        // No debe reutilizarse en una nueva solicitud.
        setVerificationState(
          "loading",
          "Renovando la verificación de seguridad...",
        );

        setSubmitting(false);

        if (api && widgetId !== undefined) {
          try {
            api.reset(widgetId);
          } catch {
            setVerificationState(
              "error",
              "No se pudo renovar la verificación. Recarga la página.",
            );
          }
        }
      }
    }
  };

  form.addEventListener("submit", submitContact);

  const siteKey = form.dataset.turnstileSiteKey?.trim();

  let verificationStarted = false;
  let verificationObserver: IntersectionObserver | undefined;

  /**
   * Elimina los mecanismos de activación diferida.
   * Una vez iniciada la verificación, no es necesario
   * continuar observando el formulario.
   */
  const stopVerificationTriggers = (): void => {
    verificationObserver?.disconnect();
    verificationObserver = undefined;

    form.removeEventListener("focusin", startVerification);
    form.removeEventListener("pointerdown", startVerification);
  };

  /**
   * Descarga e inicializa Turnstile únicamente cuando
   * el visitante se aproxima al formulario o interactúa
   * directamente con él.
   *
   * Evita solicitudes e inicializaciones duplicadas.
   */
  const startVerification = (): void => {
    if (verificationStarted || disposed || !form.isConnected || !siteKey) {
      return;
    }

    verificationStarted = true;

    stopVerificationTriggers();

    setVerificationState("loading", "Cargando verificación de seguridad...");

    void loadTurnstile()
      .then((turnstile) => {
        // Evita renderizar sobre un formulario eliminado
        // mientras la API externa estaba cargando.
        if (disposed || !form.isConnected) {
          return;
        }

        api = turnstile;

        widgetId = turnstile.render(container, {
          sitekey: siteKey,
          action: "contact",
          theme: "dark",
          language: "es",

          // El formato compacto evita desbordamientos
          // en dispositivos móviles estrechos.
          size: container.clientWidth >= 300 ? "flexible" : "compact",

          // Gestionamos nuestro propio campo oculto.
          "response-field": false,
          "refresh-expired": "auto",

          callback: (token) => {
            setVerificationState(
              "ready",
              "Verificación de seguridad completada.",
              token,
            );
          },

          "expired-callback": () => {
            setVerificationState(
              "expired",
              "Renovando la verificación de seguridad...",
            );
          },

          "error-callback": (errorCode) => {
            if (import.meta.env.DEV) {
              console.error(
                "[SECNODE] Error de Cloudflare Turnstile:",
                errorCode,
              );
            }

            setVerificationState(
              "error",
              "No se pudo completar la verificación de seguridad.",
            );
          },

          "timeout-callback": () => {
            setVerificationState(
              "expired",
              "La verificación agotó su tiempo. Inténtalo nuevamente.",
            );
          },

          "unsupported-callback": () => {
            setVerificationState(
              "error",
              "Tu navegador no admite la verificación de seguridad.",
            );
          },
        });
      })
      .catch((error: unknown) => {
        if (import.meta.env.DEV) {
          console.error("[SECNODE] Error al inicializar Turnstile:", error);
        }

        setVerificationState(
          "error",
          "No fue posible cargar la verificación de seguridad. Recarga la página e inténtalo nuevamente.",
        );
      });
  };

  /**
   * Libera tanto los mecanismos de activación diferida
   * como los recursos asociados al widget.
   */
  cleanup = () => {
    disposed = true;

    stopVerificationTriggers();

    tokenInput.value = "";
    submitButton.disabled = true;

    form.removeEventListener("submit", submitContact);

    if (api && widgetId !== undefined) {
      api.remove(widgetId);
    }
  };

  // Una configuración incompleta debe mantener
  // bloqueado el envío desde el primer momento.
  if (!siteKey) {
    setVerificationState(
      "error",
      "La verificación de seguridad no está configurada.",
    );

    return;
  }

  // Estado inicial: todavía no se realizan solicitudes
  // hacia los servidores de Cloudflare.
  setVerificationState(
    "idle",
    "La verificación se iniciará automáticamente al acercarte al formulario.",
  );

  // Permite iniciar la verificación mediante teclado,
  // ratón o interacción táctil.
  form.addEventListener("focusin", startVerification);
  form.addEventListener("pointerdown", startVerification);

  // Compatibilidad con navegadores que no disponen
  // de IntersectionObserver.
  if (!("IntersectionObserver" in window)) {
    startVerification();

    return;
  }

  // Comienza la descarga antes de que el formulario
  // llegue completamente al área visible del visitante.
  verificationObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        startVerification();
      }
    },
    {
      root: null,
      rootMargin: "600px 0px",
      threshold: 0,
    },
  );

  verificationObserver.observe(form);
}

// Compatibilidad con la carga directa de páginas sin ClientRouter.
// Inicializar el formulario sin depender de ClientRouter.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", setupContactForm, {
    once: true,
  });
} else {
  setupContactForm();
}
