# LinkedIn

Written for product managers, support leads and customer success people, not developers. One post per language; post them on different days.

## English

I built a small tool for a problem I kept meeting: the feedback that would tell a team what to build next sits in exports, interview notes and documents full of names, emails and phone numbers, and pasting that into an AI is not allowed.

Painfold cleans the file first, in your browser. It finds the personal data (names, emails, phone numbers, IBANs, addresses, and more, in German and English), replaces each value with a placeholder, and lets you review every finding before you download the cleaned file. Excel, Word and PDF files come back in the same format. Nothing is uploaded: there is no server, and a test proves it on every change to the code.

Then, if you want, it reads the cleaned feedback with your own AI key or a local model and sorts it into what your customers are trying to get done, what frustrates them, and what they wish for: the customer side of the value proposition canvas. Every number is counted in code, every quote is verified word for word, and the report shows which channel, plan or country a theme comes from and how it changes over time.

How well it works is measured on a labelled test set and published, with the known gaps: on 2026-11-30, 97 % of 325 test names were removed. (Check painfold.com/accuracy for the current numbers before posting.)

It is open source and free to use; the analysis costs what your AI provider charges. Try it with the built-in example, no account needed: painfold.com

I would like to hear what your feedback files contain that it does not catch yet.

## Deutsch

Ich habe ein kleines Werkzeug für ein Problem gebaut, das mir immer wieder begegnet ist: Das Feedback, das einem Team sagen würde, was es als Nächstes bauen soll, liegt in Exporten, Interviewnotizen und Dokumenten voller Namen, E-Mail-Adressen und Telefonnummern, und das darf man nicht in eine KI einfügen.

Painfold bereinigt die Datei zuerst, im Browser. Es findet die personenbezogenen Daten (Namen, E-Mail-Adressen, Telefonnummern, IBANs, Adressen, österreichische Sozialversicherungsnummern und mehr, auf Deutsch und Englisch), ersetzt jeden Wert durch einen Platzhalter und lässt Sie jeden Fund prüfen, bevor Sie die bereinigte Datei herunterladen. Excel-, Word- und PDF-Dateien kommen im selben Format zurück. Nichts wird hochgeladen: Es gibt keinen Server, und ein Test belegt das bei jeder Änderung am Code.

Danach kann es, wenn Sie wollen, das bereinigte Feedback mit Ihrem eigenen KI-Schlüssel oder einem lokalen Modell lesen und sortieren: Was will die Kundschaft erledigen, was stört sie, was wünscht sie sich. Jede Zahl wird im Code gezählt, jedes Zitat wörtlich geprüft, und der Bericht zeigt, aus welchem Kanal, Tarif oder Land ein Thema kommt und wie es sich über die Zeit verändert.

Wie gut das funktioniert, ist an einem beschrifteten Testsatz gemessen und veröffentlicht, mit den bekannten Lücken: Am 30. November 2026 wurden 97 % von 325 Testnamen entfernt. (Vor dem Posten die aktuellen Zahlen auf painfold.com/accuracy prüfen.)

Painfold ist Open Source und kostenlos; die Analyse kostet, was Ihr KI-Anbieter verrechnet. Probieren Sie es mit dem eingebauten Beispiel, ohne Konto: painfold.com/de/

Mich interessiert, was in Ihren Feedback-Dateien steht, das es noch nicht erkennt.
