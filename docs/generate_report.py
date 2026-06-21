from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    Image,
    ListFlowable,
    ListItem,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from PIL import Image as PILImage, ImageDraw, ImageFont
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "docs"
CFG_DIR = OUT_DIR / "cfg"
PDF_PATH = OUT_DIR / "rapport_analyse_api_bancaire.pdf"


def draw_cfg(filename, title, nodes, edges):
    CFG_DIR.mkdir(parents=True, exist_ok=True)
    width, height = 1600, 1000
    image = PILImage.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(image)

    try:
        title_font = ImageFont.truetype("DejaVuSans-Bold.ttf", 34)
        box_font = ImageFont.truetype("DejaVuSans.ttf", 22)
        edge_font = ImageFont.truetype("DejaVuSans.ttf", 20)
    except OSError:
        title_font = ImageFont.load_default()
        box_font = ImageFont.load_default()
        edge_font = ImageFont.load_default()

    draw.text((40, 20), title, fill="black", font=title_font)

    for node_id, node in nodes.items():
        x1, y1, x2, y2 = node["box"]
        draw.rounded_rectangle([x1, y1, x2, y2], radius=18, outline="black", width=3, fill="#F3F7FF")
        lines = node["text"].split("\n")
        total_h = sum(draw.textbbox((0, 0), ln, font=box_font)[3] for ln in lines) + (len(lines) - 1) * 6
        current_y = y1 + (y2 - y1 - total_h) / 2
        for ln in lines:
            bbox = draw.textbbox((0, 0), ln, font=box_font)
            txt_w = bbox[2] - bbox[0]
            txt_h = bbox[3] - bbox[1]
            draw.text((x1 + (x2 - x1 - txt_w) / 2, current_y), ln, fill="black", font=box_font)
            current_y += txt_h + 6

    def center_right(b):
        return (b[2], (b[1] + b[3]) // 2)

    def center_left(b):
        return (b[0], (b[1] + b[3]) // 2)

    def center_bottom(b):
        return ((b[0] + b[2]) // 2, b[3])

    def center_top(b):
        return ((b[0] + b[2]) // 2, b[1])

    anchors = {
        "right": center_right,
        "left": center_left,
        "bottom": center_bottom,
        "top": center_top,
    }

    for edge in edges:
        src, dst = edge["from"], edge["to"]
        src_anchor = edge.get("from_anchor", "bottom")
        dst_anchor = edge.get("to_anchor", "top")
        x1, y1 = anchors[src_anchor](nodes[src]["box"])
        x2, y2 = anchors[dst_anchor](nodes[dst]["box"])

        draw.line([x1, y1, x2, y2], fill="black", width=3)
        arrow_size = 12
        if abs(x2 - x1) >= abs(y2 - y1):
            if x2 > x1:
                p1, p2 = (x2 - arrow_size, y2 - arrow_size // 2), (x2 - arrow_size, y2 + arrow_size // 2)
            else:
                p1, p2 = (x2 + arrow_size, y2 - arrow_size // 2), (x2 + arrow_size, y2 + arrow_size // 2)
        else:
            if y2 > y1:
                p1, p2 = (x2 - arrow_size // 2, y2 - arrow_size), (x2 + arrow_size // 2, y2 - arrow_size)
            else:
                p1, p2 = (x2 - arrow_size // 2, y2 + arrow_size), (x2 + arrow_size // 2, y2 + arrow_size)
        draw.polygon([(x2, y2), p1, p2], fill="black")

        label = edge.get("label")
        if label:
            lx = (x1 + x2) // 2 + edge.get("label_dx", 0)
            ly = (y1 + y2) // 2 + edge.get("label_dy", 0)
            draw.rectangle([lx - 20, ly - 16, lx + 42, ly + 16], fill="white")
            draw.text((lx - 14, ly - 10), label, fill="black", font=edge_font)

    image.save(CFG_DIR / filename)


def build_cfgs():
    draw_cfg(
        "cfg_create_account.png",
        "CFG 1 - POST /api/accounts (Creation de compte)",
        {
            "n1": {"box": (80, 120, 400, 220), "text": "Debut\nLire owner, type,\ninitialDeposit"},
            "n2": {"box": (80, 290, 400, 390), "text": "owner invalide ?"},
            "n3": {"box": (80, 460, 400, 560), "text": "Retour 400"},
            "n4": {"box": (540, 290, 860, 390), "text": "type invalide ?"},
            "n5": {"box": (540, 460, 860, 560), "text": "Retour 400"},
            "n6": {"box": (1000, 290, 1320, 390), "text": "deposit invalide ?"},
            "n7": {"box": (1000, 460, 1320, 560), "text": "Retour 400"},
            "n8": {"box": (540, 640, 860, 760), "text": "Creer objet compte\n+ transaction initiale\nsi deposit > 0"},
            "n9": {"box": (540, 830, 860, 930), "text": "Push dans accounts\nRetour 201"},
        },
        [
            {"from": "n1", "to": "n2"},
            {"from": "n2", "to": "n3", "label": "Oui", "label_dx": -20},
            {"from": "n2", "to": "n4", "from_anchor": "right", "to_anchor": "left", "label": "Non"},
            {"from": "n4", "to": "n5", "label": "Oui", "label_dx": -20},
            {"from": "n4", "to": "n6", "from_anchor": "right", "to_anchor": "left", "label": "Non"},
            {"from": "n6", "to": "n7", "label": "Oui", "label_dx": -20},
            {"from": "n6", "to": "n8", "from_anchor": "bottom", "to_anchor": "top", "label": "Non"},
            {"from": "n8", "to": "n9"},
        ],
    )

    draw_cfg(
        "cfg_list_accounts.png",
        "CFG 2 - GET /api/accounts (Liste des comptes)",
        {
            "n1": {"box": (120, 150, 460, 260), "text": "Debut\nresult = accounts"},
            "n2": {"box": (120, 350, 460, 460), "text": "query.type present ?"},
            "n3": {"box": (120, 540, 460, 650), "text": "Filtrer par type"},
            "n4": {"box": (620, 350, 960, 460), "text": "query.owner present ?"},
            "n5": {"box": (620, 540, 960, 650), "text": "Filtrer par owner"},
            "n6": {"box": (370, 780, 710, 900), "text": "Retour 200\n{ total, accounts }"},
        },
        [
            {"from": "n1", "to": "n2"},
            {"from": "n2", "to": "n3", "label": "Oui"},
            {"from": "n2", "to": "n4", "from_anchor": "right", "to_anchor": "left", "label": "Non"},
            {"from": "n3", "to": "n4", "from_anchor": "right", "to_anchor": "left"},
            {"from": "n4", "to": "n5", "label": "Oui"},
            {"from": "n4", "to": "n6", "from_anchor": "bottom", "to_anchor": "top", "label": "Non"},
            {"from": "n5", "to": "n6"},
        ],
    )

    draw_cfg(
        "cfg_get_account_by_id.png",
        "CFG 3 - GET /api/accounts/:id (Detail compte)",
        {
            "n1": {"box": (260, 180, 760, 300), "text": "Debut\naccount = findAccount(id)"},
            "n2": {"box": (260, 390, 760, 510), "text": "account existe ?"},
            "n3": {"box": (120, 620, 500, 740), "text": "Retour 404\nCompte introuvable"},
            "n4": {"box": (560, 620, 940, 740), "text": "Retour 200\nsanitizeAccount(account)"},
        },
        [
            {"from": "n1", "to": "n2"},
            {"from": "n2", "to": "n3", "from_anchor": "left", "to_anchor": "top", "label": "Non"},
            {"from": "n2", "to": "n4", "from_anchor": "right", "to_anchor": "top", "label": "Oui"},
        ],
    )

    draw_cfg(
        "cfg_deposit.png",
        "CFG 4 - POST /api/accounts/:id/deposit",
        {
            "n1": {"box": (80, 120, 380, 220), "text": "Debut\nTrouver compte"},
            "n2": {"box": (80, 280, 380, 380), "text": "Compte existe ?"},
            "n3": {"box": (80, 440, 380, 540), "text": "Retour 404"},
            "n4": {"box": (500, 280, 800, 380), "text": "amount > 0 ?"},
            "n5": {"box": (500, 440, 800, 540), "text": "Retour 400"},
            "n6": {"box": (920, 280, 1220, 380), "text": "balance += amount\nCreer transaction"},
            "n7": {"box": (920, 520, 1220, 620), "text": "Push transaction\nRetour 200"},
        },
        [
            {"from": "n1", "to": "n2"},
            {"from": "n2", "to": "n3", "label": "Non"},
            {"from": "n2", "to": "n4", "from_anchor": "right", "to_anchor": "left", "label": "Oui"},
            {"from": "n4", "to": "n5", "label": "Non"},
            {"from": "n4", "to": "n6", "from_anchor": "right", "to_anchor": "left", "label": "Oui"},
            {"from": "n6", "to": "n7"},
        ],
    )

    draw_cfg(
        "cfg_withdraw.png",
        "CFG 5 - POST /api/accounts/:id/withdraw",
        {
            "n1": {"box": (60, 110, 350, 210), "text": "Debut\nTrouver compte"},
            "n2": {"box": (60, 250, 350, 350), "text": "Compte existe ?"},
            "n3": {"box": (60, 390, 350, 490), "text": "Retour 404"},
            "n4": {"box": (430, 250, 720, 350), "text": "amount > 0 ?"},
            "n5": {"box": (430, 390, 720, 490), "text": "Retour 400"},
            "n6": {"box": (800, 250, 1090, 350), "text": "amount <= balance ?"},
            "n7": {"box": (800, 390, 1090, 490), "text": "Retour 400\nSolde insuffisant"},
            "n8": {"box": (1170, 250, 1460, 350), "text": "balance -= amount\nCreer transaction"},
            "n9": {"box": (1170, 500, 1460, 600), "text": "Push transaction\nRetour 200"},
        },
        [
            {"from": "n1", "to": "n2"},
            {"from": "n2", "to": "n3", "label": "Non"},
            {"from": "n2", "to": "n4", "from_anchor": "right", "to_anchor": "left", "label": "Oui"},
            {"from": "n4", "to": "n5", "label": "Non"},
            {"from": "n4", "to": "n6", "from_anchor": "right", "to_anchor": "left", "label": "Oui"},
            {"from": "n6", "to": "n7", "label": "Non"},
            {"from": "n6", "to": "n8", "from_anchor": "right", "to_anchor": "left", "label": "Oui"},
            {"from": "n8", "to": "n9"},
        ],
    )


def p(txt, style):
    return Paragraph(txt, style)


def bullet_list(items, style):
    return ListFlowable(
        [ListItem(Paragraph(item, style), leftIndent=10) for item in items],
        bulletType="bullet",
        start="circle",
        leftIndent=20,
    )


def build_pdf():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="Sub", parent=styles["Heading2"], fontSize=13, spaceAfter=8, spaceBefore=10))
    styles.add(ParagraphStyle(name="Body", parent=styles["BodyText"], fontSize=10.5, leading=14))
    styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=9.5, leading=12))

    doc = SimpleDocTemplate(
        str(PDF_PATH),
        pagesize=A4,
        rightMargin=1.5 * cm,
        leftMargin=1.5 * cm,
        topMargin=1.3 * cm,
        bottomMargin=1.3 * cm,
    )

    story = []
    story.append(Paragraph("Rapport complet - API Systeme de Transaction Bancaire", styles["Title"]))
    story.append(Paragraph("Base de code analysee: src/index.js et src/swagger.js", styles["Small"]))
    story.append(Spacer(1, 0.35 * cm))

    story.append(Paragraph("1) Besoins", styles["Sub"]))
    story.append(
        bullet_list(
            [
                "Permettre aux clients de creer des comptes bancaires avec un type (courant/epargne).",
                "Permettre les operations de depot et de retrait via API REST.",
                "Fournir une consultation des comptes et du detail d un compte.",
                "Exposer une documentation Swagger exploitable en local et en production Render.",
                "Garantir des validations minimales de securite metier (montants positifs, solde suffisant).",
            ],
            styles["Body"],
        )
    )

    story.append(Paragraph("2) Specifications fonctionnelles", styles["Sub"]))
    story.append(
        bullet_list(
            [
                "Creation de compte: POST /api/accounts avec owner obligatoire, type valide, depot initial >= 0.",
                "Liste des comptes: GET /api/accounts avec filtres optionnels type et owner.",
                "Detail de compte: GET /api/accounts/{id}.",
                "Depot: POST /api/accounts/{id}/deposit avec amount > 0.",
                "Retrait: POST /api/accounts/{id}/withdraw avec amount > 0 et amount <= balance.",
                "Historique: GET /api/accounts/{id}/transactions avec filtre type optionnel.",
            ],
            styles["Body"],
        )
    )

    story.append(Paragraph("3) Specifications non fonctionnelles", styles["Sub"]))
    story.append(
        bullet_list(
            [
                "Performance: reponse rapide car stockage en memoire (latence faible en dev/demo).",
                "Scalabilite: limitee par le stockage en memoire (perte de donnees au redemarrage).",
                "Disponibilite: endpoint de statut GET / et deploiement Render.",
                "Interoperabilite: API JSON + CORS actif + documentation OpenAPI 3.0.",
                "Maintenabilite: code route par route, validation explicite et schemas Swagger.",
                "Securite de base: validation des entrees; authentification non implementee (risque connu).",
            ],
            styles["Body"],
        )
    )

    story.append(Paragraph("4) Acteurs et cas d utilisation", styles["Sub"]))
    story.append(
        bullet_list(
            [
                "Acteur principal: Client bancaire (consommateur de l API).",
                "Acteur secondaire: Administrateur/Developpeur (supervision, test, documentation).",
                "UC1 Creer compte: client soumet owner/type/depot initial.",
                "UC2 Consulter comptes: client obtient la liste globale ou filtree.",
                "UC3 Effectuer depot: client credite un compte existant.",
                "UC4 Effectuer retrait: client debite un compte si solde suffisant.",
                "UC5 Consulter detail/historique: client suit le solde et les transactions.",
            ],
            styles["Body"],
        )
    )

    story.append(Paragraph("5) API (synthese)", styles["Sub"]))
    api_data = [
        ["Methode", "Endpoint", "Description", "Codes principaux"],
        ["POST", "/api/accounts", "Creer un compte", "201, 400"],
        ["GET", "/api/accounts", "Lister les comptes", "200"],
        ["GET", "/api/accounts/{id}", "Detail d un compte", "200, 404"],
        ["POST", "/api/accounts/{id}/deposit", "Depot", "200, 400, 404"],
        ["POST", "/api/accounts/{id}/withdraw", "Retrait", "200, 400, 404"],
        ["GET", "/api/accounts/{id}/transactions", "Historique", "200, 404"],
        ["GET", "/api-docs", "Swagger UI", "200"],
    ]
    t = Table(api_data, colWidths=[2.1 * cm, 5.2 * cm, 6.2 * cm, 3.2 * cm])
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0B5394")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.6, colors.grey),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
            ]
        )
    )
    story.append(t)
    story.append(Spacer(1, 0.25 * cm))

    story.append(Paragraph("6) Control Flow Graph (5 fonctionnalites)", styles["Sub"]))
    cfg_items = [
        ("6.1 CFG - Creation de compte", "cfg_create_account.png"),
        ("6.2 CFG - Liste des comptes", "cfg_list_accounts.png"),
        ("6.3 CFG - Detail compte", "cfg_get_account_by_id.png"),
        ("6.4 CFG - Depot", "cfg_deposit.png"),
        ("6.5 CFG - Retrait", "cfg_withdraw.png"),
    ]
    for title, img in cfg_items:
        story.append(Paragraph(title, styles["Heading3"]))
        story.append(Image(str(CFG_DIR / img), width=17.3 * cm, height=10.0 * cm))
        story.append(Spacer(1, 0.2 * cm))

    story.append(Paragraph("7) Differents chemins (paths) identifies", styles["Sub"]))
    path_lines = [
        "F1 Creation compte: P1 owner invalide -> 400; P2 owner ok + type invalide -> 400; P3 owner/type ok + deposit invalide -> 400; P4 toutes validations OK + deposit=0 -> 201; P5 toutes validations OK + deposit>0 -> 201 + transaction initiale.",
        "F2 Liste comptes: P1 sans filtres; P2 filtre type uniquement; P3 filtre owner uniquement; P4 double filtre type+owner.",
        "F3 Detail compte: P1 compte inexistant -> 404; P2 compte existant -> 200.",
        "F4 Depot: P1 compte inexistant -> 404; P2 montant invalide -> 400; P3 depot valide -> 200.",
        "F5 Retrait: P1 compte inexistant -> 404; P2 montant invalide -> 400; P3 solde insuffisant -> 400; P4 retrait valide -> 200.",
    ]
    story.append(bullet_list(path_lines, styles["Body"]))

    story.append(Paragraph("8) Strategie de couverture et table de coverage", styles["Sub"]))
    story.append(
        Paragraph(
            "Jeu de tests theorique minimal propose pour couvrir les decisions principales du code source.",
            styles["Body"],
        )
    )
    coverage_table = [
        ["ID Test", "Scenario", "Fonction", "Statement cible", "Branch cible"],
        ["T1", "Creation owner vide", "POST /accounts", "Bloc validation owner", "owner invalide = vrai"],
        ["T2", "Creation type invalide", "POST /accounts", "Bloc validation type", "type invalide = vrai"],
        ["T3", "Creation deposit negatif", "POST /accounts", "Bloc validation deposit", "deposit invalide = vrai"],
        ["T4", "Creation valide sans depot", "POST /accounts", "Creation + push compte", "deposit > 0 = faux"],
        ["T5", "Creation valide avec depot", "POST /accounts", "Creation transaction initiale", "deposit > 0 = vrai"],
        ["T6", "Liste sans filtre", "GET /accounts", "Retour liste", "type? faux, owner? faux"],
        ["T7", "Liste avec filtres", "GET /accounts", "2 filtres executes", "type? vrai, owner? vrai"],
        ["T8", "Detail compte inexistant", "GET /accounts/:id", "Retour 404", "account existe? faux"],
        ["T9", "Detail compte existant", "GET /accounts/:id", "Retour 200", "account existe? vrai"],
        ["T10", "Depot compte inexistant", "POST /deposit", "Retour 404", "account existe? faux"],
        ["T11", "Depot montant invalide", "POST /deposit", "Retour 400", "amount > 0 ? faux"],
        ["T12", "Depot valide", "POST /deposit", "Maj balance + transaction", "amount > 0 ? vrai"],
        ["T13", "Retrait compte inexistant", "POST /withdraw", "Retour 404", "account existe? faux"],
        ["T14", "Retrait montant invalide", "POST /withdraw", "Retour 400", "amount > 0 ? faux"],
        ["T15", "Retrait solde insuffisant", "POST /withdraw", "Retour 400 insuffisant", "amount <= balance ? faux"],
        ["T16", "Retrait valide", "POST /withdraw", "Maj balance + transaction", "amount <= balance ? vrai"],
    ]
    ct = Table(coverage_table, colWidths=[1.6 * cm, 4.0 * cm, 3.2 * cm, 4.2 * cm, 4.4 * cm])
    ct.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#38761D")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(ct)
    story.append(Spacer(1, 0.25 * cm))

    story.append(Paragraph("9) Resultat de couverture (sur le scope analyse)", styles["Sub"]))
    story.append(
        bullet_list(
            [
                "Statement coverage estime: 100% sur les 5 fonctionnalites retenues (avec T1..T16).",
                "Branch coverage estime: 100% sur les decisions majeures des 5 CFG.",
                "Remarque: la couverture est methodologique (analyse statique des chemins), pas issue d un outil automatise (Jest/nyc).",
            ],
            styles["Body"],
        )
    )

    story.append(Paragraph("10) Limites et ameliorations recommandees", styles["Sub"]))
    story.append(
        bullet_list(
            [
                "Persistance: remplacer le tableau en memoire par une base de donnees.",
                "Securite: ajouter authN/authZ, rate limit et journalisation.",
                "Qualite: automatiser les tests + rapport de couverture reelle (nyc).",
                "Robustesse: gerer collisions accountNumber et validations metier supplementaires.",
            ],
            styles["Body"],
        )
    )

    doc.build(story)


if __name__ == "__main__":
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    build_cfgs()
    build_pdf()
    print(f"PDF genere: {PDF_PATH}")
