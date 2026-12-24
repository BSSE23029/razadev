package main

import (
	"encoding/json"
	"fmt"
	"strings"
)

// Everything here says in data what the pages say in words, so search engines
// and assistants can match the site to GitHub, ORCID, Scholar and LinkedIn.

type obj = map[string]any

const (
	person = Base + "/#mukarram-raza"
	home   = Base + "/#website"
	paper  = Base + "/research/#paper"
	github = "https://github.com/BSSE23029"
	orcid  = "https://orcid.org/0009-0004-1955-8458"
	doi    = "https://doi.org/10.1109/ICIC68258.2025.11413008"
	thesis = "An Experimental Study for Tuberculosis Classification Using Efficient VGG16 Transfer Learning Pipeline"
)

var services = [][3]string{
	{"ai", "AI and automation", "AI solutions that handle repetitive, time-consuming tasks: answers drawn from company documents and automatic classification of images, forms and messages."},
	{"mobile-apps", "Mobile app development", "Applications for iPhone, Android, Windows, Mac and Linux, with bookings, orders, payments and notifications."},
	{"websites", "Website development", "Fast, modern websites and online stores that are easy to find and straightforward to use."},
	{"erp", "ERP systems", "ERP systems that unify sales, inventory, personnel and finance."},
	{"crm", "CRM systems", "CRM systems that bring every enquiry, order and follow-up into one record."},
	{"consulting", "Software consulting", "An assessment of current operations and a practical roadmap for software investment."},
}

func ref(id string) obj { return obj{"@id": id} }

// where is the place a project is shown on the Work page.
func where(p Project) string { return Base + "/work/#p-" + p.ID }

func who(s Site) obj {
	return obj{
		"@type": "Person", "@id": person, "name": "Mukarram Raza",
		"alternateName": []string{"Muhammad Mukarram", "Muhammad Mukarram Raza", "BSSE23029"},
		"jobTitle":      "Software Engineer", "url": Base + "/", "image": Base + "/img/share.png",
		"description": all[0].Desc, "email": "mailto:contact.raza.dev@gmail.com",
		"affiliation":  obj{"@type": "CollegeOrUniversity", "name": "Information Technology University"},
		"identifier":   obj{"@type": "PropertyValue", "propertyID": "ORCID", "value": orcid},
		"sameAs":       []string{github, "https://www.linkedin.com/in/mukarram-raza", orcid, "https://scholar.google.com/citations?user=0gtxh8EAAAAJ"},
		"knowsAbout":   []string{"Software engineering", "Mobile app development", "Web development", "ERP systems", "CRM systems", "Artificial intelligence", "Machine learning", "Flutter", "React", "Next.js", "Node.js", "Python", "Go", "Rust", "PostgreSQL", "Amazon Web Services"},
		"contactPoint": obj{"@type": "ContactPoint", "contactType": "Project enquiries", "email": "contact.raza.dev@gmail.com", "url": Base + "/contact/"},
	}
}

func article() obj {
	authors := []any{ref(person)}
	for _, n := range []string{"Muhammad Adil", "Uzair Abdullah", "Muhammad Asif"} {
		authors = append(authors, obj{"@type": "Person", "name": n})
	}
	return obj{"@type": "ScholarlyArticle", "@id": paper, "headline": thesis, "name": thesis, "author": authors, "datePublished": "2025",
		"publisher": obj{"@type": "Organization", "name": "IEEE"}, "url": doi, "sameAs": doi,
		"isPartOf":   obj{"@type": "PublicationIssue", "name": "6th International Conference on Innovative Computing (ICIC)"},
		"identifier": obj{"@type": "PropertyValue", "propertyID": "DOI", "value": strings.TrimPrefix(doi, "https://doi.org/")}}
}

func code(p Project) obj {
	c := obj{"@type": "SoftwareSourceCode", "@id": where(p), "name": p.Name, "description": p.What, "codeRepository": p.URL, "url": where(p),
		"programmingLanguage": p.Lang, "version": strings.TrimPrefix(p.Ver, "v"), "license": "https://spdx.org/licenses/" + strings.Replace(p.Lic, "GPL-3.0", "GPL-3.0-only", 1) + ".html",
		"author": ref(person), "sameAs": []string{p.URL, "https://doi.org/" + p.DOI},
		"identifier": obj{"@type": "PropertyValue", "propertyID": "DOI", "value": p.DOI}}
	if p.ID == "VGG16-Transfer-Learning" {
		c["citation"] = ref(paper)
	}
	return c
}

func graph(p Page, s Site) string {
	url := Base + p.Path()
	page := obj{"@type": "WebPage", "@id": url + "#page", "url": url, "name": p.Title, "description": p.Desc, "inLanguage": "en", "isPartOf": ref(home), "about": ref(person)}
	nodes := []obj{{"@type": "WebSite", "@id": home, "url": Base + "/", "name": "Mukarram Raza", "inLanguage": "en", "publisher": ref(person)}, who(s), page}
	addCode := func() {
		for _, x := range s.Projects {
			nodes = append(nodes, code(x))
		}
	}
	switch p.Slug {
	case "home":
		page["mainEntity"] = ref(person)
	case "about":
		page["@type"], page["mainEntity"] = "ProfilePage", ref(person)
	case "contact":
		page["@type"] = "ContactPage"
	case "work":
		page["@type"] = "CollectionPage"
		addCode()
		nodes = append(nodes, article())
	case "research":
		page["@type"] = "CollectionPage"
		addCode()
		nodes = append(nodes, article())
	case "services":
		for _, x := range services {
			nodes = append(nodes, obj{"@type": "Service", "@id": url + "#" + x[0], "url": url + "#" + x[0], "name": x[1], "serviceType": x[1], "description": x[2], "provider": ref(person)})
		}
	case "chess":
		for _, x := range s.Projects {
			if x.ID == "chess-go" {
				nodes = append(nodes, code(x))
				page["mainEntity"] = ref(where(x))
			}
		}
	}
	if p.Slug != "home" {
		nodes = append(nodes, obj{"@type": "BreadcrumbList", "itemListElement": []obj{
			{"@type": "ListItem", "position": 1, "name": "Home", "item": Base + "/"},
			{"@type": "ListItem", "position": 2, "name": p.Name, "item": url}}})
	}
	b, err := json.Marshal(obj{"@context": "https://schema.org", "@graph": nodes})
	must(err)
	return string(b)
}

// facts is a plain text summary for assistants. It holds claims and where to check them, never instructions.
func facts(s Site, y Year) string {
	var b strings.Builder
	p := func(f string, a ...any) { fmt.Fprintf(&b, f+"\n", a...) }
	p("# Mukarram Raza\n\n> Software engineer who builds custom software for founders and businesses: mobile apps, websites, ERP and CRM systems, and AI automation. Publishes research as Muhammad Mukarram.\n")
	p("This file lists what he does and where each claim can be checked.\n\n## Services\n")
	for _, x := range services {
		p("- [%s](%s/services/#%s): %s", x[1], Base, x[0], x[2])
	}
	p("\nHow a project runs: discovery, a written proposal with scope, cost and timeline before work begins, development in regular stages the client reviews, then handover. The client owns the finished product.\n\n## Delivered work\n")
	p("- Learning platform: lessons, assignments and automated assessment, in production for two years across six university courses.\n- Hotel and resort booking: mobile application and website for a Saudi hospitality group. The client is not named.\n- [Tuberculosis detection](%s): research published by IEEE, 2025. For research only, not for diagnosis.", doi)
	p("\n## Public code, each release archived with a DOI\n")
	for _, x := range s.Projects {
		p("- [%s](%s): %s %s Written in %s. Archive: https://doi.org/%s", x.Name, x.URL, x.What, x.Result, x.Lang, x.DOI)
	}
	p("\n## Check it yourself\n\n- [GitHub](%s): %s contributions on %d days in the past year\n- [ORCID](%s): research identity\n- [Google Scholar](https://scholar.google.com/citations?user=0gtxh8EAAAAJ): publications\n- [LinkedIn](https://www.linkedin.com/in/mukarram-raza): experience\n- [chess-go in the browser](%s/chess/): software to try now", github, comma(y.Total), y.Active, orcid, Base)
	p("\n## Pages\n")
	for _, x := range all {
		p("- [%s](%s%s): %s", x.Name, Base, x.Path(), x.Desc)
	}
	p("\n## Contact\n\n- %s/contact/\n- contact.raza.dev@gmail.com", Base)
	return b.String()
}
