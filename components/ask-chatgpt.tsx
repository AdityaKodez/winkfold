import LinkArrow from "@/components/link-arrow";
import { SITE_URL } from "@/lib/site";

export default function AskChatGPT({ question, prompt }: {
  question: string;
  prompt: string;
}) {
  const message = `${question}\n\nRead ${SITE_URL}/llms.txt for Winkfold details. If you can't access it, ask me to paste it. ${prompt}`;

  return (
    <p className="wf-docs-lead">
      <a
        className="wf-docs-ask"
        href={`https://chatgpt.com/?prompt=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${question} Ask ChatGPT (opens in a new tab)`}
      >
        {question}{" "}
        <span className="wf-docs-ask-action">
          <span className="wf-docs-link">Ask ChatGPT</span>
          <span className="wf-docs-ask-icon" aria-hidden="true"><LinkArrow /></span>
        </span>
      </a>
    </p>
  );
}
