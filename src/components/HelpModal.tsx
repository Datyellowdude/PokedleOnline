import { useEffect } from 'react';
import { X } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="help-modal-title" className="modal-title">
            Como jogar PokéDle
          </h2>
          <button
            type="button"
            className="icon-btn square"
            onClick={onClose}
            aria-label="Fechar ajuda"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-section">
          <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: '#475569', lineHeight: 1.5 }}>
            Descubra o <strong>Pokémon secreto</strong> escolhido aleatoriamente
            usando as pistas de cada tentativa. Você não pode repetir o mesmo
            Pokémon na mesma partida.
          </p>

          <div className="legend-items" style={{ marginBottom: 4 }}>
            <span className="legend-item">
              <span className="legend-dot green" />
              <strong>Verde:</strong> exato / corresponde
            </span>
            <span className="legend-item">
              <span className="legend-dot yellow" />
              <strong>Amarelo:</strong> próximo ou parcial
            </span>
            <span className="legend-item">
              <span className="legend-dot red" />
              <strong>Vermelho:</strong> diferente / distante
            </span>
          </div>
        </div>

        <div className="modal-section">
          <h3 className="modal-section-title">Regras das colunas</h3>
          <ul className="help-rule-list">
            <li className="help-rule-item">
              <div>
                <strong>Tipo:</strong> Verde quando os tipos forem idênticos. Se apenas
                um tipo coincidir, somente o tipo correspondente recebe destaque
                verde e o outro fica em vermelho.
              </div>
            </li>
            <li className="help-rule-item">
              <div>
                <strong>Geração:</strong> Verde na mesma geração, amarelo se estiver a
                1 geração de distância (±1) e vermelho se estiver a 2 ou mais.
                As setas <strong>↑ / ↓</strong> indicam se a geração secreta é maior
                ou menor.
              </div>
            </li>
            <li className="help-rule-item">
              <div>
                <strong>Estágio evolutivo:</strong> 1º, 2º ou 3º estágio na linha
                evolutiva (ex.: Pichu = 1º, Pikachu = 2º, Raichu = 3º). Verde no
                mesmo estágio, amarelo no adjacente (±1) e vermelho nos extremos.
              </div>
            </li>
            <li className="help-rule-item">
              <div>
                <strong>Última evolução:</strong> Mostra se o Pokémon já está na
                sua forma final (<em>Sim</em>) ou se ainda possui próxima evolução
                (<em>Não</em>). Verde quando coincidir com o Pokémon secreto.
              </div>
            </li>
            <li className="help-rule-item">
              <div>
                <strong>Habitat e Cor:</strong> Classificação oficial da Pokédex
                (via PokéAPI). Verde quando for igual e vermelho quando for
                diferente.{' '}
                <em>
                  Nota: Pokémon das gerações 4 a 9 possuem habitat &ldquo;Desconhecido&rdquo;
                  na PokéAPI oficial; nas Configurações você pode filtrar apenas as
                  Gerações 1 a 3 se quiser jogar 100% com habitats definidos.
                </em>
              </div>
            </li>
          </ul>
        </div>
        <div className="modal-section">
          <h3 className="modal-section-title">Modos Online (Multiplayer)</h3>
          <ul className="help-rule-list">
            <li className="help-rule-item">
              <div>
                <strong>Corrida 1v1:</strong> O servidor sorteia 1 Pokémon secreto. Os
                dois jogadores alternam em <strong>turnos com 15 segundos</strong> cada
                para dar um palpite na mesma tabela. Quem acertar primeiro vence!
              </div>
            </li>
            <li className="help-rule-item">
              <div>
                <strong>Duelo 1v1:</strong> Cada jogador escolhe o Pokémon secreto que o
                oponente terá de descobrir. Ambos jogam em paralelo e vence quem
                descobrir em <strong>menos tentativas</strong>!
              </div>
            </li>
            <li className="help-rule-item">
              <div>
                <strong>Battle Royale (1v1v1v1):</strong> Até 4 jogadores competem em
                turnos de <strong>15 segundos</strong> pelo mesmo Pokémon sorteado pelo
                servidor. Quem descobrir primeiro leva a vitória!
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
