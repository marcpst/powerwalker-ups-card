# Changelog — PowerWalker UPS Card (`custom:powerwalker-ups-card`)

Wszystkie istotne zmiany w projekcie są dokumentowane w tym pliku. Format oparty na Keep a Changelog; wersjonowanie semver.

## [3.0.0] — 2026-12-28 (przygotowane, nieopublikowane)

Główne wydanie wizualne: kompletna warstwa sterowana aktywnym motywem Home Assistant lub Halcyon, bez własnej palety statusów i bez zależności runtime od motywu. Schemat konfiguracji i zachowanie funkcjonalne pozostają wstecznie kompatybilne z 2.5.0; zmienia się wyłącznie repozytorium karty. Produkcyjny Home Assistant, integracja, UPS, Modbus, Waveshare, dashboardy i automatyzacje nie są zmieniane.

### Zmieniono

- **Role motywu zamiast palety karty:** cała warstwa wizualna używa oficjalnych tokenów Home Assistant oraz — gdy aktywny motyw je udostępnia — rzeczywistych tokenów Halcyon, każdy z jawnym fallbackiem. Karta nie importuje Halcyon, nie wykrywa go po nazwie/selektorze/fladze i działa z natywnymi motywami HA Light/Dark. Powierzchnie, rama, cień, promienie, odstępy, typografia, waga i obróbka etykiet pochodzą z motywu, w tym wyniesienie/wklęsłość Tactile/Glass, płaskość Minimal, fonty Mission/Condensed/Dot i głębia rozmycia Glass.
- **Stan bez kolorów semantycznych:** zieleń/czerwień/żółć/pomarańcz/błękit nie kodują już obciążenia, temperatury, jakości, wyniku testu baterii, połączenia ani ważności alertu. Stan przekazują tekst, wartości, liczby, ikony i stabilne `data-*`. Pozytywny i negatywny wynik testu mają identyczną wyróżnioną powierzchnię; alerty i przeciążenie pozostają neutralne, a różnicę ważności niosą treść, ikona i kolejność.
- **Czas podtrzymania i wynik testu:** zamiast żółtego/zielonego/bursztynowego gradientu radialnego wyróżnione kafelki łączą lokalny tint akcentu na natywnej powierzchni (22% normalnie, 18% hover, 16% wciśnięcie) z rzeczywistym połyskiem motywu `var(--hx-g, none)` i cieniem motywu. Gdy Halcyon ma gradienty ON, używane jest jego światło; OFF i natywne HA dają płaską powierzchnię bez zastępczego gradientu. Usunięto wszystkie literalne kolory i gradienty z bloku stylów.
- **Wykresy i mierniki:** wskaźnik obciążenia, linia/pole temperatury i symbole ostrzeżeń używają wyliczonego accent-text; bateria używa accent-text dla wypełnienia i 20% tinta akcentu dla pustych pól. Brak progowych palet odczytu.
- **Diagnostyka:** zachowany układ terminala i monospace, ale panel jest natywną powierzchnią motywu: tło surface-2, promień kafelka, cień/wklęsłość lub styl płaski, linia i typografia z motywu, etykiety muted, wartości głównym atramentem, prompt accent-text, warning mocnym atramentem zamiast czerwieni. Hover/wciśnięcie/fokus używają ról motywu.
- **Edytor:** nagłówek i kontrolki dziedziczą fonty, powierzchnie, narożniki, cienie i przypadek etykiet motywu; przyciski kolejności/reset mają cień well. Przełączanie motywu zmienia computed styles bez modyfikacji konfiguracji.
- **Preferencje:** wysokie contrast/reduced transparency usuwają dekoracyjny filtr i połysk, przywracając płaską powierzchnię; forced-colors mapuje na Canvas/CanvasText/Highlight, reduced motion wyłącza przejścia. Wszystkie dotychczasowe funkcje, mapowania, wiele UPS, Recorder, more-info, widoczność, układ i edytor pozostają bez zmian.
- **Dokumentacja i pakiet:** README EN/PL, informacje o wydaniu 3.0.0, metadane wersji i walidator opisują nową architekturę. Brak zmian w integracji lub rejestrach Modbus.

### Testy

- `npm run check`: składnia, walidacja pakietu i **7569 kontroli Node**, w tym brak literalnej palety/gradientów, fallbacki wszystkich prywatnych tokenów, opcjonalny połysk, neutralne alerty i media preferencji.
- **29 testów w rzeczywistym headless Firefox**: pełna macierz 44 wariantów (21 bazowych motywów Halcyon × gradienty ON/OFF + HA Light/Dark) na żywo w jednym dokumencie, kontrasty, cienie, promienie, typografia, sheen ON/OFF, alerty/przeciążenie, Diagnostyka i edytor we wszystkich bazowych motywach, pełna regresja funkcji. Bez screenshotów.
- Wyniki Chromium, ryzyka i ograniczenia weryfikacji opisuje raport wdrożeniowy; wersja pozostaje przygotowana do publikacji dopiero po końcowych kontrolach i zgodzie właściciela. Zmiany na produkcyjnym HAOS nie były wykonywane.

## [2.5.0] — 2026-12-28

Wydanie niezawodnej widoczności parametrów, adaptacji Diagnostyki do motywu i wyrazistszego żółtego czasu podtrzymania. Wstecznie kompatybilne wobec konfiguracji 2.3/2.4; zmienia wyłącznie repozytorium karty. Nie aktualizuje produkcyjnego Home Assistant, integracji PowerWalker UPS, rejestrów Modbus, UPS, Waveshare, dashboardów ani automatyzacji.

### Dodano

- **Trzy niezależne tryby każdego kafelka:** `tile_display_modes` z wartościami `auto` (domyślny), `always_show` i `always_hide`. Nowy graf w edytorze pokazuje dla każdego z 15 kafelków czytelną nazwę, rolę i natywny selektor **Sposób wyświetlania**: Automatycznie / Zawsze pokazuj / Zawsze ukrywaj. Zmiana natychmiast emituje kompletną mapę i zsynchronizowane kopie `tiles`/`tile_layout.visible`, zachowuje rozmieszczenie, kolejność, sekcje, mapowania i nieznane opcje oraz przetrwa odświeżenie i ponowne otwarcie edytora. Stare jawne `false` migrują do `always_hide`, a `true`/brak do `auto`.
- **Wiarygodna klasyfikacja braku obsługi:** Automatycznie ukrywa wyłącznie parametr potwierdzony jako nieobsługiwany. Źródłem są opcjonalne atrybuty encji `powerwalker_ups_parameter_supported: false` / `powerwalker_ups_supported: false` albo wąska, rozszerzalna reguła potwierdzonego przypadku. Zaimplementowana reguła obejmuje `battery_voltage_negative` i rejestr `0x00AB` z kodem `0xFFFF`; działa tylko na wybranym urządzeniu własnej integracji, gdy inny jego odczyt jest prawidłowy. Chwilowe `unavailable` (awaria, restart, błąd), brak encji, `unknown` i wartości nieprawidłowe nie są automatycznie ukrywane. Prawdziwa wartość, także zero, natychmiast przywraca kafelek automatyczny. Ręczne mapowanie na encję zewnętrzną nie jest klasyfikowane regułą sprzętową.
- **Zawsze pokazuj z uczciwym brakiem danych:** przy braku wartości kafelek wyświetla czytelne **Niedostępne** / **Unavailable**, bez jednostki, zera ani sztucznych wartości; zachowuje dokładny `data-reading-state` i przyczynę w etykiecie. Zawsze ukrywaj ukrywa kafelek nawet z prawidłową wartością, bez pozostawiania dziury i bez utraty przypisania. DOM udostępnia `data-display-mode`, `data-support`, `data-support-evidence`, `data-effective-visible` i `data-forced-unavailable`.

### Zmieniono

- **Gradient czasu podtrzymania:** zamiast stonowanego/oliwkowego `--warning-color` kafelek ma lokalną, nasyconą paletę: głęboka złoto-żółta baza `#5b4100` (`#604400` hover) i trzy półprzezroczyste warstwy radialne żywego `#ffd400` o sile 30/16/20/22%. Biały tekst i ikony osiągają 4.87:1 normalnie i 4.71:1 po najechaniu względem najjaśniejszej warstwy. Wymiary, typografia i układ się nie zmieniają. Zielony gradient wyniku testu baterii pozostał punktem odniesienia bez zmian; neutralny stan niedostępny nadal używa powierzchni motywu.
- **Diagnostyka adaptująca się do motywu:** terminal zachowuje monospace, hierarchię etykieta/wartość i jedną dyskretną ramkę, ale wszystkie kolory pochodzą ze standardowych tokenów aktywnego motywu HA: tła, tekstu, pomocniczego, linii, akcentu i błędu. W HA Light ma jasną powierzchnię i ciemny tekst, w HA Dark ciemną powierzchnię i jasny tekst, a motywy niestandardowe aktualizują paletę na żywo. Tło, obramowanie, etykiety, wartości, prompt, chevron, hover, aktywny wiersz, błąd i obrys fokusu używają lokalnych zmiennych; brak stałej zielonej palety, `--hx-*` i `--halcyon-*`. `forced-colors` mapuje kolory na systemowe, a ograniczony ruch wyłącza przejścia.
- **Dokumentacja i pakiet:** README EN/PL opisują `tile_display_modes`, tabelę zachowań, źródła dowodów i jawne ograniczenie braku ogólnych metadanych w integracji, nowy gradient i adaptacyjny terminal. Informacje o wydaniu, wersja `2.5.0` i walidator pakietu zostały zaktualizowane. Bez screenshotów i bez zmian produkcyjnych.

### Testy

- `npm run check`: składnia, walidacja pakietu i **7516 kontroli Node**. Pełna macierz trzech trybów dla wszystkich 15 kafelków, dowody z metadanych i znanej reguły, awaria całego urządzenia, pojedyncze `unavailable`, brak encji, `unknown`, zero, ręczne mapowanie zewnętrzne, powrót wartości na tym samym węźle, migracja 2.3/2.4, zapis/odczyt oraz zachowanie trybów przy przenoszeniu i resecie układu.
- **28 testów w rzeczywistym headless Firefox** lokalnie: tryby i dowody w DOM/computed styles, ponowne upakowanie siatki po ukryciu, powrót po awarii, edytor przy 320–1100 px, zapis i ponowny odczyt, paleta i kontrast terminala w 14 profilach motywów oraz żółty runtime z białym tekstem przy niezmienionym zielonym gradiencie. CI powtarza pełny zestaw na pinned Firefox ESR.
- **28 testów w rzeczywistym Chromium 141.0.7390.37** lokalnie (headless, ten sam kontrolowany mock, bez screenshotów); szczegółowe wyniki i różnice syntetycznego `DataTransfer` opisuje raport wydania.

## [2.4.0] — 2026-12-28

Wydanie swobodnego układu kafelków, diagnostyki braku wartości i czytelnego terminala w Diagnostyce. Wstecznie kompatybilne wobec konfiguracji 2.3.0 i starszych; zmienia wyłącznie kartę i jej repozytorium. Nie aktualizuje produkcyjnego Home Assistant, integracji PowerWalker UPS, rejestrów Modbus, UPS, dashboardów ani automatyzacji.

### Dodano

- **Kanoniczny model rozmieszczenia:** opcjonalna lista `tile_layout` z jednym rekordem `{id, section, position, visible}` dla każdego z 15 rzeczywistych kafelków. Sekcje `main`, `electrical` i `battery` są dowolnymi celami przenoszenia, a nie sztywnymi właścicielami kafelków. Każdy kafelek można przenieść do każdej pary sekcji oraz zmienić kolejność w obrębie sekcji. `tile_order` i `tiles` pozostają akceptowanymi, synchronizowanymi kopiami zgodności; identyfikatory ról i mapowania encji się nie zmieniają.
- **Swobodny drag and drop i dostępna klawiatura:** natywne przeciąganie wiersza wstawia kafelek przed lub za celem wskazanym przez położenie wskaźnika, również w innej sekcji. Każda sekcja ma strefę końcową dopisującą kafelek. Przygaszone źródło, wyróżnienie docelowego wiersza/sekcji oraz linia wstawienia 3px pokazują wynik przed upuszczeniem; opuszczenie, upuszczenie i zakończenie przeciągania czyszczą oznaczenia. Przyciski **Przenieś wyżej** / **Przenieś niżej** działają także przez granicę sekcji, z wyłączonymi tylko globalnymi krańcami. Fokus i komunikat `aria-live` podają nazwę, nową sekcję i pozycję. Można przenosić ukryte kafelki oraz pełnowymiarowe wiersze czasu podtrzymania i temperatury; te ostatnie zachowują `grid-column: 1 / -1`, nie rozciągają połówek i nie wymagają wypełniania przerw siatki.
- **Migracja i reset:** konfiguracja 2.3.0 bez `tile_layout` jest mapowana z dotychczasowych sekcji i `tile_order`, z zachowaniem kolejności, ukrycia i wszystkich ustawień. Duplikaty, nieznane ID, złe sekcje i pozycje są bezpiecznie normalizowane; brakujące kafelki trafiają w domyślne miejsca. **Przywróć domyślny układ** resetuje wyłącznie sekcje i pozycje, zachowując widoczność, mapowania, tytuł, urządzenie i nieznane opcje.
- **Diagnostyka braku wartości:** każdy kafelek ujawnia szczegółowy `data-reading-state`: `ok`, `missing`, `unknown`, `unavailable` lub `invalid`. Etykieta dostępności zawiera zlokalizowany powód, a stan `invalid` dotyczy również liczbowych odczytów diagnostycznych zamiast wyświetlania surowego tekstu jako poprawnej wartości. Prawdziwe zero pozostaje widoczne z jednostką, a podpisane wartości dodatnie/ujemne nie są mylone z brakiem. `unknown`, `unavailable`, `null`, brak encji i wartości nieliczbowe lub nieskończone nigdy nie stają się zerem; nie ma cichego przełączania na encję automatyczną przy nieprawidłowym mapowaniu ręcznym. Dodano testy pełnego przepływu: rejestracja i zmieniony `entity_id`, `hass.states`, mapowanie automatyczne i ręczne, formatowanie, jednostki oraz renderowanie.

### Zmieniono

- **Redesign Diagnostyki:** stały, ciemny terminal `#101510` z jedną dyskretną ramką nagłówka i treści, etykietami z normalną pisownią w stonowanym szaro-zielonym monospace oraz ważniejszymi wartościami `#8DFF9A` w monospace (większy rozmiar i waga 600). Długie wartości zawijają się w komórce, wąskie karty układają etykietę nad wartością, a błędy mają miękki łososiowy ton. Paleta używa wyłącznie lokalnych zmiennych karty i standardowych mechanizmów CSS; nie zależy od Halcyon ani prywatnych tokenów. `forced-colors` mapuje ją na kolory systemowe, a ograniczony ruch wyłącza przejścia. Funkcjonalność 20 pól, 17 przycisków `hass-more-info`, zwijania i odczytu tylko do odczytu pozostała bez zmian.
- **Dokumentacja i pakiet:** README EN/PL opisują `tile_layout`, migrację 2.3.0, swobodne przenoszenie, dostępność, kroki danych i wygląd terminala. Dodano informacje o wydaniu 2.4.0, wpis changelogu, wersję w metadanych i walidatorze oraz nowe testy DOM i przeglądarkowe. Bez screenshotów i bez zmian produkcyjnych.

### Testy

- `npm run check`: składnia, walidacja pakietu i **7057 kontroli Node**.
- Rzeczywisty Firefox: pełny zestaw **26 testów** DOM/computed styles, w tym wszystkie pary sekcji dla drag and drop, ukryte i pełnowymiarowe kafelki, migracja 2.3.0, trwałość po ponownym otwarciu, brakujące/nieznane/niedostępne/nieprawidłowe/zerowe i ręcznie mapowane odczyty baterii, terminal w 14 profilach motywów oraz długi numer seryjny na wąskiej karcie.
- Rzeczywisty headless Chromium 141.0.7390.37 (Playwright build v1194): pełne **26 testów** zaliczone lokalnie; dodatkowo zaufane przeciągnięcie myszą potwierdziło natywną sekwencję zdarzeń, znacznik `drop-after` i przeniesienie ukrytego kafelka między sekcjami. Chromium nie pozwala ustawić `effectAllowed`/`dropEffect` na syntetycznym `DataTransfer`, więc te dwie wartości są ściśle sprawdzane w Firefoksie, a Chromium weryfikuje rzeczywisty wynik upuszczenia i znaczniki.
- Ograniczenia weryfikacji opisano w informacjach o wydaniu i raporcie; testy przeglądarkowe są kontrolowanym mockiem frontendu i nie zastępują rzeczywistego Home Assistant ani sprzętu UPS.

## [2.3.0] — 2026-12-28

Wydanie edytora z natywnym podglądem, kolejności kafelków, baterii ze 100 kwadratami i dopracowanych powierzchni. Wstecznie kompatybilne wobec konfiguracji 2.1/2.2; zmienia wyłącznie repozytorium karty, bez zmian produkcyjnego Home Assistant, integracji, Modbusa, UPS ani dashboardów.

### Dodano

- **Kolejność kafelków:** opcjonalna płaska tablica `tile_order` w konfiguracji Lovelace, trzy grupy odpowiadające rzeczywistym siatkom (Układ główny, Sekcja elektryczna, Sekcja baterii), uchwyty natywnego HTML5 drag and drop, przyciski **Przenieś wyżej** / **Przenieś niżej**, plakietka **Ukryty**, komunikaty `aria-live`, przywracanie fokusu i przycisk **Przywróć domyślną kolejność**. Przeciągnięcie zamienia równej wielkości kafelki w miejscu; gdy uczestniczy kafelek pełnowymiarowy, wymieniają się całe wiersze. Upuszczenia na siebie i między grupami są odrzucane. Strzałki działają o jeden krok w kolejności czytania i są wyłączone na granicy grupy. Ukryte kafelki zachowują pozycję na liście i w zapisanej kolejności, a widoczność nigdy jej nie zmienia. Reset zmienia wyłącznie kolejność. Brak `tile_order` lub nieprawidłowa wartość przywraca dotychczasową kolejność; duplikaty i nieznane identyfikatory są usuwane, brakujące kafelki dopisywane w domyślnej kolejności względnej, a połówki i pełne wiersze pakowane bez dziur i rozciągania. Tytuł, urządzenie, sekcje, encje i nieznane opcje pozostają nietknięte.
- **Bateria ze 100 kwadratami HTML/CSS:** dokładnie 100 zwykłych elementów `span` w siatce 20 × 5, po jednym na całkowity procent. Rzeczywisty wynik jest ograniczany do 0–100, zaokrąglany do liczby całkowitej i pokazywany tą samą wartością; wypełnianych jest dokładnie tyle początkowych kwadratów (0/1/50/75/99/100 → 0/1/50/75/99/100; 54,6 → 55; 99,4 → 99; 99,5 → 100). Wypełnienie korzysta z semantycznego odcienia baterii, tor jest neutralny i odrębny. `unknown`/`unavailable` pokazują myślnik, brak jednostki i licznika, zero wypełnionych kwadratów oraz przygaszony neutralny wskaźnik (opacity 0.48), nigdy fałszywe 0%. Tylko prawdziwe 0% ma licznik `0`. Te same 100 węzłów jest tworzone raz i aktualizowane wyłącznie klasami różnicy: 100 → 44 zapisuje 56 klas, 44 → niedostępny czyści 44, niedostępny → 55 dodaje 55; powtórka wartości i zmiany tylko temperatury wykonują zero zapisów segmentów. W forced-colors kwadraty mają jawne kolory systemowe `Canvas`/`CanvasText` i obramowanie 1px, a przygaszenie jest wyłączone.
- **Dokumentacja i kontrakt pakietu:** README EN/PL opisują natywny podgląd, `tile_order`, ograniczenia układu, baterię, gradienty i hierarchię powierzchni; nowe informacje o wydaniu 2.3.0, wpis changelogu, wersja w `package.json`, metadanych i walidatorze. Testy Node i rzeczywisty Firefox rozszerzone o kolejność, edytor, baterię, motywy i kontrast.

### Zmieniono

- **Usunięto własny osadzony podgląd edytora:** nie ma drugiej karty, sceny podglądu, iframe ani stanu zaznaczenia/ukrycia podglądu, metod nawigacji podglądu ani powiązanych stylów i tekstów. Jedynym podglądem jest natywny panel Home Assistant poza edytorem; kontrakt `getConfigElement()` pozostał bez zmian. Edytor jest jednokolumnowy, używa standardowych tokenów HA, nie wysyła zapytań historii ani usług i nie emituje niezamierzonych zdarzeń konfiguracji. **Zaawansowane → Ręczne mapowanie encji** pozostaje domyślnie zwinięte z wymaganym opisem, nadpisywaniem pojedynczego parametru, pustymi polami jako automatyką i wszystkimi 68 rolami w czterech grupach. Zachowano niezależną widoczność wszystkich 15 kafelków i czterech sekcji oraz zgodność starych konfiguracji.
- **Gradienty i hierarchia powierzchni:** czas podtrzymania ma bazę z 14% natywnego `--warning-color` i trzy warstwy radialnego światła o udziale 30/16/20/22% (hover: baza 20%); wynik testu baterii stosuje tę samą konstrukcję z `--success-color` dla pozytywnego, a dla negatywnego zachowuje semantykę ostrzeżenia (`--warning-color`). Neutralny/bezczynny/niedostępny pozostaje płaską powierzchnią motywu. Zwykłe kafelki danych są bezramkowe, kafelki gradientowe nie mają ramki ani cienia, zewnętrzne `ha-card` motywu daje pojedynczą ramkę 1px, kapsułki statusu nie mają ramki, a Diagnostyka zachowuje funkcjonalne obramowanie 1px nagłówka i terminala. Brak prywatnych zmiennych `--hx-*`/`--halcyon-*`, importów i liniowych gradientów; tylko standardowe tokeny HA i lokalne zmienne. Tekst i ikony są weryfikowane względem najjaśniejszej warstwy; wysokie kontrasty i ograniczona przezroczystość usuwają dekoracyjne gradienty, forced-colors mapuje granice na kolory systemowe, a ograniczony ruch wyłącza przejścia i transformacje.
- **Testy i wersja:** 2.3.0; `npm run check` i 5340 kontroli Node; 22 testy w rzeczywistym headless Firefox lokalnie i w CI ESR. Testy przeglądarkowe nie generują screenshotów, używają kontrolowanego mocka i programowych interakcji DOM; forced-colors pozostaje kontraktem CSS na hoście macOS. Produkcyjny Home Assistant nie jest aktualizowany przez publikację.

## [2.2.0] — 2026-12-28

Wydanie UX edytora i dopracowania wizualnego. Wstecznie kompatybilne wobec konfiguracji 2.1.0; zmienia wyłącznie repozytorium karty i jej prezentację, bez zmian produkcyjnego Home Assistant.

### Dodano

- **Przebudowany edytor wizualny:** szeroki układ dwukolumnowy z ustawieniami po lewej i żywym podglądem rzeczywistej karty po prawej; przy szerokości panelu edytora poniżej 840 px kolumny układają się pionowo bez poziomego przepełnienia.
- **Interaktywny podgląd jako nawigacja:** kliknięcie dowolnego z 15 kafelków albo Diagnostyki otwiera właściwą grupę widoczności, płynnie przewija wiersz do widoku (natychmiast przy `prefers-reduced-motion`), ustawia fokus na polu wyboru, nakłada chwilowy impuls oraz trwałe wyróżnienie wiersza i kafelka. Kliknięcie podglądu nigdy nie zmienia widoczności ani konfiguracji, nie emituje `config-changed` i nie wysyła `hass-more-info`.
- **Niezależna widoczność 15 rzeczywistych kafelków:** `tiles` przechowuje przełączniki dla obciążenia, baterii, czasu podtrzymania, napięcia wejściowego/wyjściowego, mocy czynnej/pozornej, częstotliwości wejściowej/bypass, prądu wyjściowego, napięcia bypass, temperatury, wyniku testu baterii i napięć baterii +/−. Cztery dotychczasowe przełączniki sekcji, w tym całej Diagnostyki, pozostały.
- **Stan ukrycia w podglądzie:** ukryty kafelek jest lekko przygaszony (opacity 0.5) z delikatną przerywaną obwódką i pozostaje w pełni obecny oraz klikalny. Wybrany ukryty kafelek zachowuje przygaszenie i otrzymuje obwódkę wyboru. Prawdziwy dashboard nadal używa normalnego ukrycia.
- **Zaawansowane → Ręczne mapowanie encji:** domyślnie zwinięta sekcja z wymaganym opisem i wyjaśnieniem nadpisywania pojedynczego parametru, pól opcjonalnych oraz znaczenia pustego pola. Wszystkie 68 ról zachowane w grupach Status i identyfikacja, Parametry elektryczne, Szczegóły baterii i Diagnostyka, z czytelną nazwą i kanonicznym technicznym entity_id.

### Zmieniono

- **Gradient czasu podtrzymania:** głębsza, półprzezroczysta baza barwiona standardowym tokenem `--warning-color` na powierzchni motywu oraz dwie warstwy radialnego światła z tego samego tokenu. Brak płaskiej plamy, prywatnego sheenu i liniowych gradientów.
- **Gradient wyniku testu baterii:** pozytywny wynik ma bazę i dwie warstwy radialne z `--success-color`; negatywny z `--warning-color`; neutralny/nieznany/niedostępny pozostaje płaską neutralną powierzchnią. Semantyka wyniku bez zmian.
- **Kontrast ikon na wyniku testu:** ikona używa mocnego tekstu motywu w delikatnym pierścieniu zamiast przygaszonego wypełnionego wells; wszystkie teksty i ikony aktywnych gradientów oraz stanu neutralnego osiągają co najmniej 4,5 w macierzy motywów.
- **Dostępność:** preferencje Increased contrast, Reduced transparency i forced-colors przywracają neutralne płaskie tło bez gradientu; Reduced motion wyłącza animację wyróżnienia i wybiera natychmiastowe przewijanie. Edytor używa wyłącznie standardowych tokenów HA i lokalnych zmiennych.
- **Zgodność:** brak `tiles` w starym configu oznacza wszystkie kafelki widoczne; istniejące `sections`, `entities`, `device_id`, `name` i ręczne nadpisania pozostają. Automatyczne wykrywanie, wiele UPS, historia Recorder, diagnostyka i interakcje `hass-more-info` bez zmian.
- **Dokumentacja i pakiet:** README EN/PL, informacje o wersji 2.2.0, walidator pakietu oraz metadane wersji zaktualizowane. Test Node obejmuje 3435 kontroli, a rzeczywisty Firefox 17 scenariuszy, w tym pełny edytor. Bez screenshotów.

## [2.1.0] — 2026-12-28 (candidate, not published)

Wydanie porządkowe i dostępnościowe. **Zmiany lokalne; produkcja pozostaje na 2.0.0, a dotychczasowe tagi i historia nie są zmieniane.**

### Poprawiono

- Wykres temperatury nie dzieli już jednego trendu na fragmenty z powodu pustych bloków Recorder. Recorder zapisuje zmiany stanu, więc brak wierszy przy niezmienionej wartości nie jest przerwą w pomiarach. Rzeczywiste obserwacje po obu stronach łączą się w ciągłą linię; jawne rekordy niepoprawne/niedostępne nadal tworzą przerwę bez interpolacji.
- Przerwa z bloku zawierającego wyłącznie wartości niepoprawne jest przenoszona na następną poprawną obserwację. Zduplikowane znaczniki czasu są prawidłowo łączone przez uśrednienie wartości i sumę logiczną informacji o przerwie. Brak zakresu czasu nie tworzy już `NaN` we współrzędnych SVG.
- Etykiety terminala diagnostycznego i wartości niedostępne używają adaptacyjnej mieszanki tekstu głównego i powierzchni motywu, jeśli pomocniczy kolor motywu ma zbyt niski kontrast na zabarwionej powierzchni.
- CI nie zależy już od przestarzałej akcji HACS ani od brakującego pakietu `firefox-esr` w Ubuntu. Testy przeglądarkowe instalują przypięty oficjalne archiwum Firefox ESR od Mozilla i sprawdzają jego SHA-256.

### Zmieniono

- Motywowanie korzysta wyłącznie ze standardowych tokenów Home Assistant i dziedziczenia CSS. Usunięto wszystkie odwołania runtime do Halcyon i prywatnych zmiennych `--hx-*`. Czas podtrzymania ma subtelny radialny odcień tokenu ostrzeżenia, pozytywny test baterii tokenu sukcesu, negatywny tokenu ostrzeżenia, a nieznany jest płaski neutralny. Brak ukośnego połysku i zależności od flag gradientów prywatnego motywu.
- Dekoracyjne odcienie są wyłączane przez `prefers-contrast: more`, `prefers-reduced-transparency: reduce` i `forced-colors: active`; animacja fal nadal respektuje `prefers-reduced-motion`.
- Diagnostyka to kompaktowy raport w stylu terminala monospace z promptem `>_`, nagłówkiem natywnego `<details>` i trzema grupami. Zachowano wszystkie 20 pól; 17 wierszy opartych na encjach nadal wysyła `hass-more-info` dla tej samej encji, a trzy wartości statyczne są nieinteraktywne. Usunięto kafelkową siatkę i dekoracyjne ikony parametrów. Etykiety układają się nad wartościami na wąskich kartach.
- README (EN/PL) opisuje instalację przez natywny Marketplace lub ręcznie, bezpieczne cache-busting URL, prawdziwe zachowanie Recorder przy rzadkich zmianach, motywy i diagnostykę. `hacs.json` pozostaje wymaganym plikiem metadanych czytanym przez natywny Marketplace, nie oznacza instalacji HACS.
- Metadane wersji: 2.1.0 w `package.json`, runtime, metadanych wydania i walidatorze. Kontrakt encji integracji `powerwalker_ups >=2.0.0` bez zmian.

## [2.0.0] — 2026-12-28

First product/HACS publication candidate. **Prepared/tested in mock harnesses; production remains on 1.3.3 until separately approved and deployed.**

### Added

- Automatic discovery of devices owned by `powerwalker_ups` (registry platform/unique-ID roles, HA suffix fallback), multi-UPS `device_id` selection in YAML/visual editor, manual per-role alternative entities and independent caches for several UPS cards. No foreign/native UPS integration is adopted.
- Temperature sparkline fed by official authenticated `hass.callWS("history/history_during_period")` for the mapped temperature entity only. Four-hour window, five-minute arithmetic-mean aggregation, maximum 48 samples, chronological real timestamps, gap-aware SVG subpaths/isolated markers, time-scaled X, readable small-range Y scaling, in-memory cache, five-minute controlled refresh, in-flight dedupe and last-good retention on API failure. Removed local sampling, synthetic repetition and flat-line fabrication.
- Standalone HACS plugin payload (`dist/powerwalker-ups-card.js`, `hacs.json`, EN/PL docs, MIT license, release notes/CI/package validator).

### Changed

- Runtime tile: native optional Halcyon `--hx-g` sheen plus subtle warning-token radial wash over neutral surface; no solid yellow fill or bespoke diagonal. Respects explicit gradients off/pick off; standard HA fallback from public tokens.
- Battery-test result: positive uses Halcyon green/HA success token wash; negative is a warning-token surface (not red/green); unknown stays neutral flat. Shared strong theme text for contrast.
- Sparkline colour follows theme green/error/neutral tokens based only on battery-test result; no chart animation.
- Whole Diagnostics disclosure redesigned with shared Halcyon-style circular 40px icon wells, roomy summary/chevron, three hierarchy groups and all 20 previous fields as borderless shared tiles; unavailable styling and responsive one/two-column behavior covered by computed-style tests.
- Version 2.0.0; other accepted card UI/logic (status pills, header, 24-segment gauge, organic waves, runtime digits, alert policy) preserved.


## [1.3.3] — 2026-12-28

### Dopracowanie wizualne i integracja z Halcyon

- **Wersja:** `CARD_VERSION = "1.3.3"`, jednoplikowa karta read-only oparta wyłącznie na `hass.states`; brak zmian integracji, Modbus, encji, mapowania, interwału, automatyzacji, WANAS, dashboardów i konfiguracji HA.
- **Nagłówek i statusy:** zachowano nagłówek WANAS (`48 px`, `margin-bottom 12 px`, tytuł `20 px/500/24 px`) i kapsułki `28 px`. Rząd statusów ma `justify-content: flex-start` i `margin-bottom: 16 px`; `Praca z sieci`/`Praca z baterii` leży bezpośrednio po lewej stronie obok `Połączono`, z istniejącym gap, w tym samym wierszu. Nie zmieniano wyglądu ani semantyki kapsułek.
- **Bateria:** dwie pełnogłębokie organiczne fale z sum harmonicznych i gładką interpolacją Catmull-Rom: A `viewBox 0 0 440 20` (48 segmentów), B `viewBox 0 0 520 20` (52 segmenty), różne fazy, amplitudy i tempa. Zewnętrzny dryf `10,4 s`/`13,6 s` w przeciwnych kierunkach oraz niezależny oddech zagnieżdżonego SVG `6,7 s`/`8,9 s` (`scaleY` + pionowe przesunięcie). Tinty `24 %`/`12 %`; `prefers-reduced-motion` i stan pusty/niedostępny zatrzymują wszystkie cztery animacje. Bez korpusu i poziomych linii; poziom cieczy nadal równy SoC.
- **Obciążenie:** bez zmian — wzorzec WANAS, 24 segmenty, progi `0–20` zielony / `21–50` amber / `51–100` czerwony, dwa odcienie tego samego tokenu; ponownie przetestowane dla `0/20/21/50/51/100 %`.
- **Czas podtrzymania:** usunięto własny gradient `135deg`; natywny `--hx-g` Halcyon nakładany na `color-mix(halcyon-warn → warning-color 14%, surface-2)`, hover `18 %`. Gdy `--hx-g` jest nieobecny lub gradienty Halcyon wyłączone, pozostaje płaski tint semantyczny bez dekoracyjnego gradientu. Tekst `--halcyon-strong → --pw-text`; format `HH:MM:SS`, jednostki i brak animacji bez zmian.
- **Kafelki pomiarowe:** wszystkie 11 kafelków danych (elektryczne oraz wynik testu i napięcia baterii) mają okrągły `.pw-icon-well` `40×40 px`, tło `--halcyon-surface`, kolor `--halcyon-text-2`, promień `--halcyon-circle` (fallback `50%`), ikonę `18×18 px` wycentrowaną i gap `10 px`; fallback HA: `--primary-text-color` 8% transparent i `--secondary-text-color`. Kafelek `.pw-measure-tile` ma padding `8 px × --pw-pad` i gap `6 px`. Diagnostyka, bańka temperatury, obciążenie i bateria zachowują dedykowane wzorce.
- **Temperatura:** lokalna agregacja historii z `hass.states` (nie Recorder): pierwsza poprawna próbka od razu, kolejne tylko dla nowej wartości i po stałych `300000 ms` (5 min); próbki `{value, timestamp}`, maks. 48, odrzucane wartości niepoprawne, powtórki i timestampy cofnięte/identyczne. Brak timerów, sieci, sztucznych danych i animacji wykresu. Kolor: zielony `--success-color` tylko dla pozytywnego testu baterii, czerwony dla błędu, neutralny inaczej. Bez zmian padding ΔT.
- **Wynik testu baterii:** pozytywny — natywny `--hx-g` nad tintem `--halcyon-green` 14 %; negatywny — `--halcyon-red` 12 % (nigdy zieleń); neutralny/brak danych — zwykła powierzchnia. Kafelek nadal pół szerokości siatki, z jawną datą tylko gdy dostępna.
- **Backup i wdrożenie:** backup produkcji 1.3.2 w `/backup/powerwalker-card-1.3.3-2026-12-28/` (`www-v1.3.2/powerwalker-ups-card.js`, `139 384 B`, SHA-256 `d6351d4151a22bd73d9e6bb2080747f1a8e59812fa2628d2a0b258bf541bb074`, kopie `.storage` i `SHA256SUMS`). Wdrożony plik `/homeassistant/www/powerwalker-ups-card/powerwalker-ups-card.js`: `145 328 B`, SHA-256 `df3d03990b3996170ded57c810d797eb0d9383479b84aafd02d9f99aea5d766b`, `0644 root:root`. HTTP 200, `Content-Length: 145328`, treść identyczna z repozytorium i HAOS.
- **Lovelace:** istniejący zasób `b1e985a726df43fba6e3dc54ee1d3d60` (typ `module`) zaktualizowany natywnie z `?v=1.3.2-d6351d41` na `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=1.3.3-df3d0399`; 11 zasobów przed/po, dokładnie jeden PowerWalker, pozostałe bez zmian, bez restartu HA.
- **Testy:** `node --check` OK; Node `PASS: 1594 checks passed`; headless Firefox (Marionette, metryki DOM/computed styles, bez screenshotów) `17 testów OK` w `274,482 s`, w tym 14 profili × 5 szerokości, dynamiczne przełączenie 13 profili bez przeładowania, gradienty on/off, Night, wells, ruch obu warstw i agregacja temperatury; Python `58 testów OK`. Produkcja — świeży Firefox załadował jedyny skrypt `?v=1.3.3-df3d0399`, `constructor.version === "1.3.3"`, brak overflow i błędów po załadowaniu; well `40×40`/ikona `18×18` i style porównane z żywą Rekuperacją. Raport: `reports/powerwalker-ups-card-1.3.3-2026-12-28.md` (raport `reports/powerwalker-ups-card-1.3.3-2026-12-28.md` w repozytorium macierzystym).

## [1.3.2] — 2026-12-28

### Dopracowano UI względem karty Rekuperacji (WANAS)

- **Nagłówek:** wyłącznie tytuł urządzenia w stylu `.wa3-card-title` (`20 px`, waga medium, `line-height 24 px`, `--primary-text-color`), kontener `min-height 48 px` z `margin-bottom 12 px`, przez co odstęp tytuł→pierwsza kapsułka wynosi dokładnie `24 px` jak w Rekuperacji. Na karcie ≤ 300 px zmniejszono poziomy padding zewnętrzny, aby długa nazwa pozostała w jednej linii przy zachowaniu odstępu `24 px`.
- **Status połączenia i trybu pracy:** oba jako niezależne kapsułki `.pw-pill` w jednym wierszu `.pw-top-row` (`space-between`, height `28 px`, tło `--pw-surface-2`, promień `pill × round`, padding/gap/typografia WANAS). `Połączono` i `Praca z sieci` mają zieloną kropkę `--success-color`; `Praca z baterii` oraz `Rozłączono` czerwoną kropkę `--error-color`; nieznany/brakujący tryb jest neutralny (`Brak danych`, a przy utracie komunikacji `Brak komunikacji` z kropką `--pw-muted`). Usunięto duży blok `.pw-hero-status` z ikoną i opisem; połączenie i tryb pracy pozostają rozdzielone.
- **Obciążenie:** zachowano układ WANAS `Sprawność odzysku` (`24` segmenty, gauge `38cqi`, typografia display `20cqi/700/-0.02em`, etykieta `14/500`, jednostka `12,9/600`, padding `11/13 px`, min-height `132 px`), dopasowano gap siatki wizualnej do `clamp(8px, 2.2cqw, 12px)` i przezroczysty `1 px` border. Wprowadzono progi koloru: `0–20 %` zielony `--success-color`, `>20–50 %` amber `--warning-color`, `>50–100 %` czerwony `--error-color`, każdy z ciemniejszym nieaktywnym odcieniem `color-mix(level 58%, black)`; `unavailable` jest neutralny z zerem aktywnych segmentów. Redukcja gauge tylko poniżej `127 px` kontenera, fallback pełnej etykiety poniżej `110 px`.
- **Bateria:** usunięto prostokątny korpus i wszelkie linie/separatory powierzchni cieczy (`::before`/`::after` nieobecne); wypełnienie tworzą dwie organiczne, pełnogłębokie fale SVG (ścieżki Beziera `viewBox 0 0 200 20`, `overflow: visible`, tło `24 %` i `10 %` tintu, `5,2 s` w lewo i `7,4 s` w prawo). SoC nadal proporcjonalnie ustawia wysokość od dołu, nagłówek pozostaje odsłonięty, 0 % ukrywa wypełnienie, a `prefers-reduced-motion` wyłącza ruch.
- **Temperatura:** usunięto ikonę check i tekst statusu pod wartością; wykres jest nieanimowanym sparkline w tle dolnej części kafelka (`ΔT`-like: bańka `34 px`, linia `2 px`, obszar `18 %`, wysokość `max(22px, min(38%, calc(100% − 96px)))`). Kolor wykresu wynika z testu baterii: `ok`/`no_failure` → zielony `--success-color`, błąd → `--error-color`, nieznany/niedostępny → `--pw-muted`. Próbkę dopisuje się wyłącznie przy nowej wartości (bez interwału czasu), maksymalnie `48` w pamięci; niedostępne odczyty są pomijane, a przy istniejącej historii wykres pozostaje widoczny.
- **Wynik testu baterii:** kafelek jest połową siatki obok napięć `+`/`−` (`218×84 px` na produkcji). Pozytywny wynik ma subtelny zielony gradient z `--success-color` (16 %), negatywny czerwonawy tint `--error-color` (12 %), neutralny/nieznany zwykłą powierzchnię; data jest pokazywana tylko gdy encja udostępnia jawne `last_test_date`/`last_test`/`test_date`/`last_tested`, nigdy z `last_changed`/`last_updated`.
- **Czas podtrzymania:** subtelny gradient amber `color-mix(warning 16%, surface-2) → surface-2` z `--warning-color`, bez animacji i nowych elementów; etykieta/jednostki/separator/stan pusty używają `--pw-text` dla utrzymania kontrastu na tincie. Układ `HH:MM:SS` i logika bez zmian.
- **Zachowano:** integrację `powerwalker_ups`, Modbus, poller, interwał, encje, mapowanie, automatyzacje, dashboardy i konfigurację HA; kartę read-only opartą wyłącznie o `hass.states`, jeden plik ES module, brak `fetch`/XHR/WebSocket/usług/timerów/bibliotek, pełne PL/EN, alerty, diagnostykę i dziedziczenie publicznych tokenów HA/Halcyon.

### Testy i wdrożenie produkcyjne 1.3.2 (2026-12-28)

- `node --check` — OK; Node harness **`PASS: 1562 checks passed`**.
- Headless Firefox: **17 metod / 151 renderów — OK** (`168,3 s`); 12 motywów × 5 szerokości, progi `0/20/21/50/51/100 %`, dwa odcienie gauge, fale `0/25/50/75/100 %` + reduced motion, brak linii pod falą, kolory wykresu temperatura/test baterii, datowanie, gradienty, dynamiczna zmiana motywu bez przeładowania, stabilność DOM, PL/EN, kontrast ≥ 4,5:1.
- Python: **58 testów OK** (moduły bez harnessu HA); `test_powerwalker_ups_ha` pominięty (brak `pytest-homeassistant-custom-component`).
- Rzeczywisty ruch fal na produkcji (Marionette): fala A `−20,92 px` i fala B `+14,70 px` w `499,92 ms`, wyłącznie translacja X. Rzeczywisty render `PowerWalker Test` i `Dom`: załadowany jedyny skrypt `?v=1.3.2-d6351d41`, HTTP 200, `139 384 B`, SHA-256 `d6351d4151a22bd73d9e6bb2080747f1a8e59812fa2628d2a0b258bf541bb074`, karta `1.3.2`; nagłówek, kapsułki i kafelek obciążenia porównane bezpośrednio z żywą kartą Rekuperacji (patrz raport).
- Wdrożenie: `/homeassistant/www/powerwalker-ups-card/powerwalker-ups-card.js` (`139 384 B`, `0644 root:root`, SHA-256 `d6351d41…`), zasób `b1e985a726df43fba6e3dc54ee1d3d60` zaktualizowany w miejscu z `?v=1.3.1-6fd940b7` na `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=1.3.2-d6351d41` (11 zasobów przed/po, jeden PowerWalker, bez duplikatu, bez restartu HA).
- Backup/rollback: `/backup/powerwalker-card-1.3.2-2026-12-28/` — kopia `www-v1.3.1/powerwalker-ups-card.js` (`6fd940b7…`), `storage/{lovelace_resources,lovelace_dashboards,lovelace.powerwalker_test,lovelace.dashboard_dom}` oraz `SHA256SUMS` zweryfikowane `sha256sum -c`. Rollback: przywróć plik 1.3.1 z backupu i ustaw ten sam zasób z powrotem na `?v=1.3.1-6fd940b7` (bez restartu HA).

### Ograniczenia

- Testy przeglądarkowe są lokalne (mock `ha-icon`, profile tokenów); rzeczywisty HAOS zweryfikowano w aktywnym motywie Halcyon Modern dark na dashboardach `PowerWalker Test` i `Dom`. Nie testowano fizycznego telefonu, rzeczywistego zaniku zasilania ani przełączenia motywu w UI HA w tej iteracji; dynamiczna zmiana motywu bez przeładowania jest pokryta testem harnessu na tej samej stronie.
- Test `test_powerwalker_ups_ha` wymagający HA Core/pytest nie został uruchomiony lokalnie; nie dotyczy warstwy prezentacji. Historia temperatury na świeżo otwartym dashboardzie zaczyna się od jednej próbki (zgodnie z założeniem).

## [1.3.1] — 2026-12-28

### Poprawiono — korekta wizualna względem komponentów karty Rekuperacji

- **Status połączenia:** zamiast płaskiego tekstu z kropką jest kapsułka zgodna z `Połączono` z Rekuperacji: wysokość `28 px`, zaokrąglone tło z `--pw-surface-2` (promień `calc(--pw-pill × --pw-round)`), kropka `clamp(4px, 1.4cqw, 6px)`, tekst `13 px` czcionką body w tokenie wyciszonym, bez ikony, obramowania i cienia. `Rozłączono` ma czerwoną kropkę i tekst `color-mix(danger 55%, text)` (kontrast ≥ 4,5:1 także na jasnych motywach Halcyon/HA); `Brak danych` ma neutralną kropkę. Kapsułka jest niezależna od trybu pracy UPS. Status `Połączono` jest wykluczany również przy aktywnym `warning_communication_lost` i przy niedostępnych encjach rdzenia.
- **Obciążenie — wzorzec `Sprawność odzysku`:** etykieta bez ikony w lewym górnym obszarze, duża wartość `%` w lewym dolnym, okrągły 24-znacznikowy gauge po prawej wyśrodkowany pionowo względem obu wierszy (`grid-row: 1 / span 2`, `clamp(36px, 38cqi, 56px)`). Ujednolicono typografię z WANAS: etykieta `fs-m` (14 px), wartość w rodzinie display `clamp(fs-xl × 1.05, 20cqi, fs-4xl)`, waga `700 + weight-shift`, `letter-spacing: -0.02em`, jednostka `clamp(fs-s, 10cqi, fs-m × 1.0714)`; gauge w akcencie motywu. Na wąskich kafelkach ≤ 130 px gauge jest zmniejszany (`clamp(36px, 30cqi, 48px)`), a ≤ 110 px etykieta zajmuje pełny wiersz i nie łamie wyrazu; przy 320 px nie ma kolizji wartości ze wskaźnikiem gauge.
- **Bateria — widoczna fala i wypełnienie poniżej nagłówka:** płyn rośnie od dolnej krawędzi w osobnym obszarze poniżej nagłówka (`--pw-battery-fill-top = padding + linia nagłówka + 6 px`); przy 100 % fala kończy się tuż pod nagłówkiem, który pozostaje całkowicie odsłonięty. Dodano dwie warstwy fal SVG (`viewBox 0 0 200 20`, szerokość 200 % kafelka, ścieżka Beziera): fala A `13 px` płynie w lewo w `5,2 s`, fala B `10 px` w prawo w `7,4 s`; animacje są liniowe i wyłącznie poziome (`translate3d`). Wypełnienie i fale używają półprzezroczystych `color-mix(... transparent)` (16 %, 21 %, 6 %) z tokenu semantycznego, dzięki czemu są widoczne i kontrastowe także na motywie Glass. Wysokość płynu nadal odpowiada dokładnie SoC (0 % — brak widocznego wypełnienia, 100 % — pełny obszar pod nagłówkiem); `prefers-reduced-motion` wyłącza animacje.
- **Temperatura — wzorzec `ΔT`:** nagłówek z okrągłą bańką `34 × 34 px` w kolorze akcentu, duża wartość w rodzinie display (`clamp(fs-xl × 1.1, 22cqi, fs-4xl)`, waga `600 + weight-shift`), status z ikoną semantyczną oraz wykres w tle w kolorze akcentu: linia `2 px`, obszar `18 %` akcentu, geometria `y = 36 − ((v − min)/(max − min)) × 30 − 3` w `viewBox 0 0 100 40`. Wysokość wykresu `max(22px, min(38%, 100% − 114px))` nie nachodzi na status. Pojedyncza próbka rysuje płaski obszar `M0 20 L100 20 L100 40 L0 40 Z`; bufor pozostaje ograniczony do **48 próbek** w pamięci i jest zasilany wyłącznie aktualizacjami `hass.states`. Brak odczytu przy istniejącej historii pozostawia wykres w kolorze wyciszonym.
- **Motywy i responsywność:** wszystkie nowe kolory, powierzchnie, promienie i typografia pochodzą z publicznych tokenów HA i opcjonalnych Halcyon z fallbackami; brak sztywnych kolorów i selektorów wariantów. Poprawiono kontrast kapsułki, tekstu nad płynem/falami oraz statusu temperatury na wszystkich 12 profilach; brak overflow i przycięć w szerokościach 320–1366 px.

### Zachowano

- Integrację `powerwalker_ups`, Modbus, poller, rejestry, interwał 15 s, encje, `unique_id`, Device/Entity Registry, konfigurację YAML, edytor (68 ról), dashboardy, automatyzacje i konfigurację HA — bez zmian.
- Kartę read-only: odczyt wyłącznie `hass.states`, brak `fetch`, XHR, WebSocket, Modbus, `callService`, `callWS`, tworzenia encji, timerów i zależności zewnętrznych; nadal jeden plik ES module i brak zależności od Halcyon/WANAS.
- Wszystkie pomiary, ostrzeżenia, alerty, diagnostykę, PL/EN, `ha-icon`/MDI, `prefers-reduced-motion`, stabilność DOM i obsługę wielu UPS/ręcznego mapowania.

### Testy i wdrożenie produkcyjne 1.3.1 (2026-12-28)

- `node --check` — OK; Node harness: **`PASS: 1329 checks passed`**.
- Headless Firefox 162.0.2 (lokalny harness, 12 profili × szerokości 320/390/768/1024/1366): **15 metod / 119 renderów — OK** (`130,7 s`), w tym nowe testy kapsułki offline we wszystkich motywach, aktywny `warning_communication_lost`, obciążenie 0/1/50/100 % przy 320/390 px oraz wykres `ΔT` i limit 48 próbek. Brak błędów JS, sieci i wywołań usług.
- Pomiar rzeczywistego ruchu fal w Firefoksie (Marionette, animacje włączone): w `516,6 ms` fala A przesunęła się o `−21,06 px`, fala B o `+14,80 px`; wyłącznie translacja X. Istniejące testy Python PowerWalker: **58 OK**.
- Wdrożono wyłącznie plik karty na HAOS: `/homeassistant/www/powerwalker-ups-card/powerwalker-ups-card.js` (`136 944 B`, `0644 root:root`, SHA-256 `6fd940b77d414b7cdf615f4f8c5c903301ac2e363fa20350e077b78a66fdbc73`) oraz URL istniejącego zasobu Lovelace `b1e985a726df43fba6e3dc54ee1d3d60` → `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=1.3.1-6fd940b7` (bez duplikatu, 11 zasobów przed/po, wszystkie ID zachowane). Bez restartu HA.
- Rzeczywisty dashboard `PowerWalker Test` po `WebDriver:Refresh` w świeżym profilu headless Firefox: załadowany jedyny skrypt PowerWalker `?v=1.3.1-6fd940b7`, HTTP 200, `136 944 B`, SHA-256 policzony w przeglądarce `6fd940b7…`, karta v1.3.1 (`window.customCards` 69, brak brakujących/zdublowanych), nowy render kapsułki, wskaźnika gauge, fal i wykresu `ΔT`; zrzut i pomiary w raporcie 1.3.1 (raport `reports/powerwalker-ups-card-1.3.1-2026-12-28.md` w repozytorium macierzystym).
- Backup/rollback: `/backup/powerwalker-card-1.3.1-2026-12-28/` (`www-v1.3.0/powerwalker-ups-card.js` SHA-256 `6e2d6685…`, kopia `lovelace_resources`, dashboardów i `SHA256SUMS`, zweryfikowane `sha256sum -c`). Rollback: przywróć plik 1.3.0 z backupu i ustaw istniejący zasób z powrotem na `?v=1.3.0-r2-6e2d6685` (to samo ID, bez restartu HA).

### Ograniczenia

- Testy wizualne 1.3.1 są lokalne (mock `ha-icon`, 12 profili tokenów); rzeczywisty frontend HAOS zweryfikowano jednym zrzutem i pomiarem DOM/CSS w aktywnym motywie Halcyon Modern dark. Nie testowano fizycznego telefonu, rzeczywistego przełączenia UPS na baterię ani ręcznego przełączania motywu w UI HA w tej sesji (dynamiczna zmiana motywu bez przeładowania jest pokryta testem harnessu).
- W konsoli rzeczywistego frontendu wystąpił niezwiązany błąd ładowania innego zasobu (`wanas-vent-card.js`) oraz generyczny wpis Firefox `uncaught exception: undefined` bez źródła; brak błędów pochodzących z karty PowerWalker.

## [1.3.0] — 2026-12-28

### Zmieniono

- **Nagłówek** jest kompaktowy: nazwa UPS (`PowerWalker VFI 1500 ICT IoT`), pod nią dyskretna zielona kropka i tekst `Połączono`; usunięto firmware z nagłówka, ikonę, obramowaną pastylkę, tło i cień statusu połączenia. Rozłączenie i błąd komunikacji prezentują czerwoną kropkę i `Rozłączono` (logika wykrywania połączenia bez zmian).
- **Status główny** jest kompaktowym wierszem bez obramowanego kontenera i bez ciężkiego tła: ikona, wartość trybu (np. `Praca z sieci`) i opis pomocniczy.
- **Usunięto cały komponent „Wszystko w porządku”** i puste miejsce po nim; przy braku zagrożeń nie jest renderowany żaden blok stanu ogólnego. Wyświetlane są wyłącznie rzeczywiste aktywne alerty i błędy o odpowiedniej ważności (`danger` / `warn` / `info`), z wizualną kolejnością problemów przed komunikatami informacyjnymi.
- **Usunięto widoczne nagłówki sekcji** (`Status główny`, `Parametry elektryczne`, `Pomiary pomocnicze`, `Szczegóły baterii` itp.); zachowano odstępy grupujące i wszystkie parametry.
- **Obciążenie** korzysta z układu kafelka WANAS Adaptive „Sprawność odzysku”: etykieta `Obciążenie` z ikoną u góry, duża wartość procentowa po lewej, 24-znacznikowy gauge po prawej (bez skali i wartości w środku). Etykieta nie łamie wyrazu w wąskim kafelku (kontener ≤ 140 px skaluje etykietę i ikonę).
- **Bateria** to zaokrąglony kafelek z animowanym zielonym płynem: wysokość wypełnienia odpowiada dokładnie rzeczywistemu poziomowi (0/25/50/75/100 %), z delikatną falą CSS, płynnym przejściem i wyłączeniem animacji przy `prefers-reduced-motion`. Zastąpiono pionową sylwetkę ogniwa; procent pozostaje czytelny nad wypełnieniem, opis stanu pochodzi z istniejącej logiki `battery_status`/`warning_low_battery`. `unavailable` prezentuje `—`, brak jednostki, neutralny kolor, brak wypełnienia i brak animacji.
- **Czas podtrzymania** to duży zegar `HH:MM:SS` z mniejszymi jednostkami `h`, `min`, `s` wycentrowanymi dokładnie pod odpowiednimi parami cyfr; rzeczywiste `0 s` daje `00:00:00`, a brak danych `—`. Usunięto stary podział na wartości główną/pomocniczą.
- **Napięcia i moce** rozdzielono na cztery niezależne kompaktowe kafelki: `Napięcie wejściowe` i `Napięcie wyjściowe` oraz `Moc czynna` (W) i `Moc pozorna` (VA) — bez pasków, wspólnej skali i grafiki porównawczej. Częstotliwość wejściowa/bypass, prąd wyjściowy i napięcie bypass pozostały osobnymi kafelkami.
- **Temperatura UPS** ma styl kafelka WANAS `Delta T`: nazwa, wartość, mała ikona i tło-sparkline w dolnej części (bez osi, legendy i ramki). Kolor linii wynika z istniejącego statusu temperatury: `ok` → token sukcesu, `danger` (przegrzanie) → token błędu, `unavailable`/neutralny → token wyciszony; w CSS obsłużono też token `warn`. Historia to ograniczony bufor w pamięci **48 próbek** na encję (aktualizowany tylko przy zmianach `hass`, bez timerów, encji, dysku i sieci); przy zbyt małej liczbie próbek rysowana jest zwykła linia bez sztucznych danych. Przy `unavailable` bez historii wykres jest ukryty.
- **Diagnostyka** to jeden zwinięty kompaktowy blok bez zagnieżdżonych grup i nagłówków; zachowuje wszystkie dotychczasowe parametry i role, bez powtarzania danych operacyjnych.
- **Motywy**: zachowano pełne dziedziczenie aktywnego motywu HA (Light/Dark i warianty Halcyon Modern, Tactile, Glass, Condensed, Minimal) przez publiczne tokeny HA i opcjonalne tokeny Halcyon z fallbackami; brak sztywnych kolorów w regułach i brak szablonów wariantowych. Karta reaguje na zmianę tokenów motywu bez przeładowania strony.
- Ujednolicono promienie, typografię, powierzchnie i odstępy kafelków; poprawiono kontrast statusu temperatury nad tłem sparkline oraz czytelność etykiety obciążenia przy 320 px.

### Zachowano

- Integrację `powerwalker_ups`, Modbus, poller, rejestry, interwał 15 s, encje, `unique_id`, Device/Entity Registry, konfigurację YAML i edytor karty (68 ról, `name`, `sections`, `entities`) — bez zmian.
- Kartę read-only: odczyt wyłącznie `hass.states`, brak `fetch`, XHR, WebSocket, Modbus, `callService`, `callWS`, tworzenia encji i jakichkolwiek operacji zapisu UPS; brak zależności od Halcyon, prywatnych API Halcyon i CDN.
- Obsługę PL/EN, `ha-icon`/MDI, `prefers-reduced-motion`, WCAG (kontrast ≥ 4.5:1), Shadow DOM, wielu UPS i ręcznego mapowania encji bez automatycznego wyboru starych `sensor.ups_*`.
- Stabilną aktualizację DOM: węzły są tworzone raz i aktualizowane w miejscu; alerty zmieniają widoczność i kolejność wizualną przez CSS `order`, bez przebudowy.

### Testy i wdrożenie produkcyjne (2026-12-28)

- `node --check` — bez błędów; Node harness `PASS: 1308 checks passed`.
- Headless Firefox (lokalny harness mockowy, 12 profili motywów × szerokości 320/390/768/1024/1366 = 60 przebiegów macierzy): **13 metod testowych / 90 renderów stron — OK** (`97,9 s`). Sprawdzono m.in.: brak overflow/przycięć, kontrast ≥ 4.5:1, baterię 0/25/50/75/100 % + `unavailable`, animację fal i `prefers-reduced-motion`, zegar `HH:MM:SS`, stany sparkline temperatury i limit 48 próbek, brak alertów / aktywne alerty / błąd komunikacji, stabilność DOM przy aktualizacjach stanów, mapowanie ręczne, brak encji, PL/EN, diagnostykę i wielofazowość, dynamiczną zmianę 12 profili motywu na tej samej stronie bez przeładowania i bez przebudowy DOM.
- Istniejące testy Python PowerWalker (`test_powerwalker_ups_card`, `decoder`, `flow_helpers`, `poller`, `static`): **58 testów OK**.
- Wdrożono wyłącznie kartę 1.3.0 na produkcyjnym HAOS: `/homeassistant/www/powerwalker-ups-card/powerwalker-ups-card.js` (`133 473 B`, `0644 root:root`, SHA-256 `6e2d66851f08cdb744af5f744db4a5253aa574e18c8552686a96d6c9f868793e`), istniejący zasób Lovelace `b1e985a726df43fba6e3dc54ee1d3d60` → `?v=1.3.0` (bez duplikatu). Bez restartu HA; HTTP 200 lokalnie i publicznie, zgodny SHA-256.
- Zweryfikowano rzeczywisty frontend HA w świeżym profilu headless Firefox: karta `powerwalker-ups-card` v1.3.0 załadowana z `?v=1.3.0`, `PowerWalker Test` renderuje `Połączono`, `Praca z sieci`, obciążenie 21 %, baterię 100 %, `00:48:14`, temperaturę i ukryte alerty; 69 kart w `window.customCards`, brak brakujących/zdublowanych typów; zmiana tokenu motywu w aktywnej stronie zmieniła wygląd karty i została przywrócona bez przeładowania (`performance navigation entries = 1`).
- Backup i rollback: `/backup/powerwalker-card-1.3.0-2026-12-28/` (`www-v1.2.0/powerwalker-ups-card.js` SHA-256 `7339a750…`, `pre-deploy-state.tar.gz`, kopia `.storage` i `SHA256SUMS`; zweryfikowany odczytem i rozpakowaniem). Rollback: przywróć plik 1.2.0 z `www-v1.2.0/` i ustaw istniejący zasób na `?v=1.2.0` (bez restartu HA). Szczegóły: raport 1.3.0 (raport `reports/powerwalker-ups-card-1.3.0-2026-12-28.md` w repozytorium macierzystym).

### Porządki i ograniczenia

- Usunięto potwierdzony nieaktywny zasób Lovelace `70eb922f75d84ebaaff4124be165be0a` (`/energy_cost_tracker/energy-cost-tracker-card.js?v=1.3.0-1`, HTTP 404, brak wpisu integracji, brak użycia w dashboardach) oraz plik AppleDouble `._powerwalker-ups-card.js` z katalogu karty na HAOS. Pozostałe zasoby i pliki innych integracji/kart pozostały nietknięte.
- Testy przeglądarkowe są lokalne/mockowe (mock `ha-icon`, profile tokenów z Halcyon 1.15.1-beta.4 i standardowego HA); nie wykonano testu fizycznego telefonu, rzeczywistego przełączenia UPS na baterię ani izolowanego HA Core. Nie deklaruje się kompatybilności z nieprzetestowanymi wersjami HA/bibliotek.

## [1.2.0] — 2026-12-27

### Dodano

- Analiza i wdrożenie hierarchii wizualnej inspirowanej zainstalowanym Halcyon 1.15.1-beta.4 (Modern, Tactile, Glass, Condensed, Minimal; publiczne tokeny motywu i wzorce `SensorCard`, `HealthCard`, Adaptive, `ART.ring`).
- Kompaktowy stan ogólny UPS: **Wszystko w porządku** (zielony check, ramka i wewnętrzny akcent) tylko przy pełnej dostępności komunikacji, istotnych danych i encji ostrzeżeń; warianty **Wykryto problemy: N** / **Aktywne komunikaty: N** (klikalne, fokus na sekcji ostrzeżeń), **Dane częściowe** oraz **Nie można ocenić stanu UPS**.
- Nowa wizualizacja baterii: własna pionowa sylwetka ogniwa (pokrywka, obrys, linie podziału, wypełnienie od dołu), duża wartość %, opis stanu dla `normal`/`reserve`/`discharging`/`low`/`depleted`/`failure` i `warning_low_battery`, bez arbitralnych progów procentowych.
- Czas podtrzymania z dominującymi minutami/godzinami i mniejszymi sekundami, większą wartością i kompaktowym kafelkiem 104 px na telefonie; pełny czas w `aria-label`.
- Przebudowany panel elektryczny: napięcia wejścia/wyjścia na wspólnej skali bez wiersza różnicy, moc czynna i pozorna na osobnych skalach W/VA z wartościami znamionowymi, połączony panel częstotliwości wejście + bypass, kompaktowa temperatura ze statusem z bitu `warning_overtemperature`, prąd wyjściowy, napięcie bypass w zwijanej podsekcji **Pomiary pomocnicze**.
- Warunkowa sekcja **Ostrzeżenia** widoczna wyłącznie przy aktywnych ostrzeżeniach; brak pustej sekcji i podsumowania „Aktywne ostrzeżenia: 0”.
- Domyślnie zwinięta diagnostyka w trzech grupach: informacje o urządzeniu (w tym handlowy i surowy model oraz **Typ UPS (rejestr)**), parametry nominalne/konfiguracja, surowe dane techniczne; bez powtarzania danych operacyjnych.
- Testy 1.2.0: Node **1203 kontrole**, headless Firefox **7 metod / 45 scenariuszy** na 12 profilach motywów, w tym wszystkie statusy baterii, warianty stanu ogólnego, przegrzanie, ręczne mapowanie, brak duplikatów i kontrast ≥ 4.5:1.
- Makiety i zrzuty mockowe 1.2.0 (Modern, Tactile, Glass, Condensed, Minimal, standardowy HA, alerty, dane częściowe, błąd komunikacji, otwarta diagnostyka) w raporcie `reports/powerwalker-ups-card-1.2.0-2026-12-27.md`.

### Wdrożono produkcyjnie (2026-12-27)

- Po akceptacji poprawionych makiet przez właściciela wdrożono wyłącznie kartę 1.2.0: `/homeassistant/www/powerwalker-ups-card/powerwalker-ups-card.js` (`150 103 B`, SHA-256 `7339a750d64180d3e4570937009c1410a1f053ef100fa48da6230476acf82079`, `0644`).
- Zaktualizowano natywnie istniejący zasób Lovelace `b1e985a726df43fba6e3dc54ee1d3d60` (`module`) z `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=1.1.0` na `...?v=1.2.0`; lista zasobów pozostała 12 pozycji, 11 pozostałych bez zmian.
- Bez restartu HA, bez zmian integracji, dashboardu `Dom`, dashboardu testowego `PowerWalker Test`, starych encji, automatyzacji, Halcyon i konfiguracji Modbus. Zweryfikowano HTTP 200 i zgodny SHA-256 dla `?v=1.2.0`, 56 encji integracji, interwał 15 s, brak błędów w logach i 10 nietkniętych starych encji UPS.
- Backup przed zmianą: `/backup/powerwalker-card-1.2.0-2026-12-27/pre-deploy-state.tar.gz` (SHA-256 `e257c79923583ff15e66012ec47c8fc601d71ab0043e1a24a3e7db618a37cb9d`) oraz karta 1.1.0 w `www-v1.1.0/powerwalker-ups-card.js` (`03cd0b4f…`). Rollback karty: przywróć plik 1.1.0 i ustaw zasób z powrotem na `?v=1.1.0`; bez restartu.
- Szczegóły: `reports/powerwalker-ups-card-1.2.0-2026-12-27.md`.

### Zmieniono

- Nagłówek: tytuł/model handlowy, firmware i status połączenia; bez zmian w identyfikatorach encji.
- Status główny: pojedynczy hero stanu pracy z opisem; usunięto powtarzany tryb pracy i kafelki „fakty”.
- `sections.battery` oznacza teraz sekcję **Szczegóły baterii** (wynik testu, napięcia +/−), a nie główną wizualizację baterii; `sections.diagnostics` ukrywa zwijaną diagnostykę.
- Etykieta `topology` w diagnostyce to **Typ UPS (rejestr)**; wartość rejestru nie jest już prezentowana w sekcji głównej jako „Topologia: Online”.
- Rozszerzono fixture motywów do 12 profili opartych na rzeczywistym `themes/halcyon.yaml` Halcyon 1.15.1-beta.4; standardowe profile HA zawierają publiczne tokeny typografii.

### Usunięto

- Wiersz różnicy napięć, kafelek trybu pracy, kafelek topologii w main, kafelek statusu baterii w szczegółach, kafelki obciążenia/mocy w panelu elektrycznym, podsumowanie ostrzeżeń i puste kafelki diagnostyczne.
- Stary poziomy pasek baterii (`.pw-battery-track`) i nieaktualne style.

### Bezpieczeństwo i kompatybilność

- Karta nadal czyta wyłącznie `hass.states`; brak `fetch`, XHR, WebSocket, Modbus, `callService`, `callWS`, tworzenia encji i zapisów. Interakcje: `hass-more-info` oraz lokalne przewinięcie/fokus ostrzeżeń; brak nowych usług.
- Zachowano YAML 1.0.0/1.1.0 (`name`, `sections`, `entities`), edytor, 68 ról, PL/EN, Shadow DOM, `ha-icon`/MDI, `prefers-reduced-motion`, brak zależności od Halcyon i CDN.
- Brak zmian integracji, pollera, rejestrów, interwału 15 s, encji, automatyzacji, dashboardu `Dom`, Halcyon i konfiguracji produkcji. Wersja 1.2.0 **została wdrożona produkcyjnie 2026-12-27** wyłącznie przez podmianę pliku karty i aktualizację istniejącego zasobu Lovelace na `?v=1.2.0`; bez restartu HA.

### Poprawiono — pełne dziedziczenie aktywnego motywu (kryterium akceptacji)

- Karta nie jest projektowana pod Halcyon Modern ani inny wariant: wszystkie kolory, powierzchnie, akcenty i kolory semantyczne pochodzą z publicznych tokenów aktywnego motywu HA (`--ha-card-*`, `--primary-*`, `--secondary-*`, `--success/warning/error/info-color`, `--divider-color`) oraz opcjonalnych tokenów Halcyon, z fallbackami; brak palety i selektorów wariantowych.
- Obramowanie karty używa `--ha-card-border-color`/`--ha-card-border-width`; cień `--ha-card-box-shadow` z opcjonalnym `--halcyon-card-shadow`; promienie paneli, kafelków i drobnych elementów są pochodnymi `--ha-card-border-radius` (a w Halcyon dodatkowo skalują się przez `--halcyon-round`). Kształt baterii również używa promienia kafelka.
- Typografia w pełni dziedziczy `--ha-font-family-body/heading`, `--ha-font-weight-normal/medium/semibold/bold`, `--ha-font-size-*`, `--ha-line-height-*`; wartości liczbowe skalują się od `--ha-font-size-xl` i honorują opcjonalne `--halcyon-number-font`/`--halcyon-num-font`/`--halcyon-number-weight`/`--halcyon-num-weight`/`--halcyon-weight-shift`, a etykiety `--halcyon-label-font/case/spacing`; uwzględniono też `--halcyon-display-spacing`/`--halcyon-num-spacing`. Edytor karty korzysta z tych samych publicznych tokenów HA.
- Usunięto zależność od wcześniejszego wariantu w testach: harness czyści poprzednie tokeny `:root` przy każdej zmianie (jak HA), a test live switch wykonuje 8 przełączeń w jednej załadowanej stronie (Modern dark → HA light → dowolny motyw HA → Tactile → Glass → Condensed → Minimal → Modern light → HA dark), sprawdzając `pageLoadCount == 1`, ten sam `loadId`, DOM, `hass`, konfigurację oraz zmianę kolorów, powierzchni, obramowań, cieni, promieni, rodzin czcionek, rozmiarów i wag.
- Dodano testowy profil „dowolnego motywu HA” (Georgia/Courier, wagi 300/450/800, rozmiary 9–16 px; 3 px ramka, 4 px promień, własny cień) i poprawione makiety dla standardowego HA light/dark, Modern, Tactile, Glass, Condensed, Minimal oraz tego motywu; dowód w JSON.
- W ramach korekty themingu (przed akceptacją) nie wykonano wdrożenia produkcyjnego ani zmian integracji/encji/automatyzacji/dashboardu `Dom`/Halcyon; brak Modbus Write. Wdrożenie 1.2.0 nastąpiło później, po akceptacji makiet — patrz `Wdrożono produkcyjnie (2026-12-27)`.

### Ograniczenia

- Weryfikacja wizualna lokalna/mockowa (headless Firefox z mockiem ikon i tokenami HA/Halcyon), także po wdrożeniu na bieżących stanach HA; live switch realizowany przez zmianę publicznych zmiennych CSS na `:root` w jednej stronie — brak dostępu do pełnego frontendu HA, fizycznego telefonu i realnego edytora UI.
- Brak `device_id`; wiele UPS wymaga ręcznego mapowania encji.
- Główne panele napięcia/mocy używają fazy R; pełna tabela faz pozostaje dla urządzeń wielofazowych.

## [1.1.0] — 2026-12-27

### Dodano

- Przebudowa wizualna inspirowana WANAS Adaptive 3.8.5: nagłówek z tokenów HA, hero statusu, kafelki powierzchni `--halcyon-surface-2` z bańkami ikon 40 px, promieniami `16px × round`, cieniem `--halcyon-tile-shadow` i stanami hover/active/focus.
- Wizualizacja obciążenia: gauge SVG z 24 znacznikami na łuku 270° od 135° (wzorzec WANAS `ART.ring`), centralna wartość i skala 0–100 %.
- Wizualizacja baterii: pasek poziomu, duża wartość procentowa, status baterii z semantycznym kolorem i czas podtrzymania.
- Porównanie napięcia wejściowego i wyjściowego na wspólnej skali (minimum 0–250 V, rozszerzanej co 50 V) z różnicą napięć i czytelnym `—` dla braków.
- Kafelek diagnostyczny **Model (Modbus)** z surowym `RT 1.5K` oraz domyślne budowanie nagłówka z nazwy handlowej **PowerWalker VFI 1500 ICT IoT** (mapowanie potwierdzonego kodu `RT 1.5K`, fallback do surowego kodu dla nieznanych modeli).
- Obsługa wszystkich 68 ról encji integracji (w tym 12 dodatkowych encji diagnostycznych i `load_segment_supported`) w kafelkach i edytorze; zwijana sekcja **Pozostałe parametry techniczne**.
- Opcjonalne mapowanie tokenów motywu na `--pw-*` z fallbackami HA/Halcyon, `--hx-g` jako opcjonalny sheen, `color-mix()` dla powierzchni i tintów; brak sztywnych kolorów motywu w regułach.
- Rozszerzone testy: Node **963 kontrole**; headless Firefox **4 metody / 20 przypadków** (Halcyon Modern dark/light, Tactile dark, standardowy HA light/dark; 320–1366 px; dynamiczna zmiana motywu; alerty; mapowanie ręczne).

### Zmieniono

- Semantyka kolorów: usunięto wymyślone progi obciążenia 50/80 % i baterii 20/50 %; stany ostrzegawcze wynikają wyłącznie z bitów ostrzeżeń i enuma `battery_status`.
- Ostrzeżenia nieaktywne pozostają ukryte i nie zajmują miejsca; aktywne są czytelnymi kartami z ikoną i opisem, z rozróżnieniem problem/info.
- Responsywność oparta na `@container` (520 px i 300 px), bez poziomego przewijania i przycinania wartości; runtime na telefonie zajmuje pełną szerokość i nie rozciąga się do wysokości gauge'a.
- `getStubConfig()` zwraca nazwę `PowerWalker VFI 1500 ICT IoT`; domyślny tytuł karty dla znanego modelu również używa nazwy handlowej.

### Bezpieczeństwo i kompatybilność

- Karta nadal czyta wyłącznie `hass.states`; brak `fetch`, WebSocket, Modbus, `callService`, `callWS`, tworzenia encji i zapisów; jedyna interakcja to `hass-more-info`.
- Zachowano dotychczasowe opcje YAML (`name`, `sections`, `entities`) i edytor wizualny; brak zmian identyfikatorów encji, `unique_id`, `entry_id` i urządzenia.
- Brak zależności od Halcyon, prywatnych API, CDN i bibliotek zewnętrznych; karta działa na standardowym motywie HA.

### Ograniczenia

- Weryfikacja wizualna oparta na lokalnym harnessie headless Firefox z rzeczywistymi stanami HA i profilami tokenów; brak fizycznego telefonu i pełnego UI HA.
- Ikony w testach przeglądarkowych są mockiem SVG; produkcyjnie używany jest natywny `ha-icon`/MDI.

## [1.0.0] — 2026-12-27

### Dodano

- Niezależna karta `custom:powerwalker-ups-card` (jeden plik ES module, Shadow DOM, bez zależności zewnętrznych/CDN).
- Cztery sekcje: status główny, parametry elektryczne (R/S/T), bateria i czas podtrzymania, diagnostyka i aktywne ostrzeżenia.
- Domyślne mapowanie wyłącznie na encje `powerwalker_ups`; ręczne nadpisania encji w `entities:`; brak zależności od integracji; brak automatycznego wyboru starych encji `sensor.ups_*`.
- Stany `unavailable`/brak danych prezentowane jako `—`; czytelny stan braku encji i błąd komunikacji.
- Stylowanie `--pw-*` z fallbackami HA, opcjonalne tokeny Halcyon, kontrast ≥ 4.5:1, `prefers-reduced-motion`, `ha-icon`/MDI.
- Responsywność (`@container`, `auto-fit`), stabilna aktualizacja DOM bez przerysowania, edytor wizualny z `config-changed`.
- Pełne tłumaczenia PL/EN (UI, enumy, ostrzeżenia, edytor, aria-label).
- Testy Node (668 kontroli, po code review ETAPU 7) i opcjonalny test headless Firefox (4 przypadki: 390/820/1366 px, Halcyon dark + HA light).

### Poprawiono w trakcie implementacji

- Ograniczono szerokość tabeli elektrycznej na szerokich ekranach (`max-width: 560px`) i zmniejszono font wartości runtime w kontenerze ≤560 px, aby uniknąć przycinania na telefonie.

### Ograniczenia

- Wdrożono na produkcyjnym HAOS 2026.12.3 (2026-12-27): zasób Lovelace + dashboard testowy `powerwalker-test`; render z rzeczywistych stanów zweryfikowany w headless Firefox 390/1366 px, bez fizycznego telefonu i pełnego UI HA.
- Brak `device_id`/auto-discovery po Device Registry; wiele UPS wymaga ręcznego mapowania encji.
