// ==============================
// SUPERSTORE RADIAL TREE - D3.JS
// ==============================

console.log("D3.js script loaded!");

// Ukuran visualisasi
const width = 900;
const radius = width / 2 - 100;

// SVG utama
const svg = d3.select("#viz-container")
    .append("svg")
    .attr("width", width)
    .attr("height", width)
    .append("g")
    .attr("transform", `translate(${width / 2}, ${width / 2})`);

// Tooltip
const tooltip = d3.select("#tooltip");

// Warna kategori
const colorScale = d3.scaleOrdinal()
    .domain(["Furniture", "Office Supplies", "Technology"])
    .range(["#6366f1", "#10b981", "#f59e0b"]);

// ==============================
// LOAD DATA
// ==============================
d3.json("data.json")
    .then(rawData => {
        if (!rawData || !rawData[0] || !rawData[0].value) {
            throw new Error("Format data.json tidak valid");
        }

        const csvText = rawData[0].value;
        const data = d3.csvParse(csvText);

        console.log("Data berhasil dimuat:", data);

        initializeFilters(data);
        updateVisualization(data);
    })
    .catch(error => {
        console.error("Gagal memuat data:", error);

        d3.select("#viz-container")
            .html(`
                <div class="text-center text-red-500 text-lg font-semibold py-20">
                    Gagal memuat data.json <br>
                    Pastikan file tersedia dan format benar.
                </div>
            `);
    });


// ==============================
// FILTER INITIALIZATION
// ==============================
function initializeFilters(data) {
    const yearFilter = d3.select("#yearFilter");
    const quarterFilter = d3.select("#quarterFilter");

    // Tahun unik
    const years = [...new Set(data.map(d => d.Year))].sort();

    // Quartal unik
    const quarters = [...new Set(data.map(d => d.Quartal))].sort();

    // Tambahkan Tahun
    years.forEach(year => {
        yearFilter.append("option")
            .attr("value", year)
            .text(year);
    });

    // Tambahkan Quartal
    quarters.forEach(q => {
        quarterFilter.append("option")
            .attr("value", q)
            .text(q);
    });

    // Event listener
    yearFilter.on("change", () => applyFilters(data));
    quarterFilter.on("change", () => applyFilters(data));

    // Reset
    d3.select("#resetFilter").on("click", () => {
        yearFilter.property("value", "all");
        quarterFilter.property("value", "all");
        updateVisualization(data);
    });
}


// ==============================
// APPLY FILTERS
// ==============================
function applyFilters(data) {
    const selectedYear = d3.select("#yearFilter").property("value");
    const selectedQuarter = d3.select("#quarterFilter").property("value");

    let filteredData = data;

    if (selectedYear !== "all") {
        filteredData = filteredData.filter(d => d.Year === selectedYear);
    }

    if (selectedQuarter !== "all") {
        filteredData = filteredData.filter(d => d.Quartal === selectedQuarter);
    }

    updateVisualization(filteredData);
}


// ==============================
// BUILD HIERARCHY
// ==============================
function buildHierarchy(data) {
    const root = {
        name: "Superstore",
        children: []
    };

    const yearMap = d3.group(data, d => d.Year);

    yearMap.forEach((yearData, year) => {
        const yearNode = {
            name: year,
            children: []
        };

        const quarterMap = d3.group(yearData, d => d.Quartal);

        quarterMap.forEach((quarterData, quarter) => {
            const quarterNode = {
                name: quarter,
                children: []
            };

            const categoryMap = d3.rollup(
                quarterData,
                v => v.length,
                d => d.Category
            );

            categoryMap.forEach((count, category) => {
                quarterNode.children.push({
                    name: category,
                    value: count
                });
            });

            yearNode.children.push(quarterNode);
        });

        root.children.push(yearNode);
    });

    return root;
}


// ==============================
// UPDATE VISUALIZATION
// ==============================
function updateVisualization(data) {
    svg.selectAll("*").remove();

    const hierarchyData = buildHierarchy(data);

    const root = d3.hierarchy(hierarchyData);

    const treeLayout = d3.tree()
        .size([2 * Math.PI, radius]);

    treeLayout(root);

    // ==========================
    // LINKS
    // ==========================
    svg.selectAll(".link")
        .data(root.links())
        .enter()
        .append("path")
        .attr("class", "link")
        .attr("fill", "none")
        .attr("stroke", "#cbd5e1")
        .attr("stroke-width", 1.5)
        .attr("d", d3.linkRadial()
            .angle(d => d.x)
            .radius(d => d.y)
        );

    // ==========================
    // NODES
    // ==========================
    const nodes = svg.selectAll(".node")
        .data(root.descendants())
        .enter()
        .append("g")
        .attr("transform", d => `
            rotate(${d.x * 180 / Math.PI - 90})
            translate(${d.y},0)
        `);

    nodes.append("circle")
        .attr("r", d => d.depth === 0 ? 8 : 5)
        .attr("fill", d => {
            if (d.depth === 3) return colorScale(d.data.name);
            if (d.depth === 2) return "#8b5cf6";
            if (d.depth === 1) return "#06b6d4";
            return "#ef4444";
        })
        .attr("stroke", "white")
        .attr("stroke-width", 2)
        .on("mouseover", function(event, d) {
            d3.select(this)
                .transition()
                .duration(200)
                .attr("r", 9);

            tooltip
                .style("display", "block")
                .html(`
                    <strong>${d.data.name}</strong><br>
                    ${d.data.value ? `Jumlah: ${d.data.value}` : ""}
                `)
                .style("left", `${event.pageX + 10}px`)
                .style("top", `${event.pageY - 20}px`);
        })
        .on("mousemove", function(event) {
            tooltip
                .style("left", `${event.pageX + 10}px`)
                .style("top", `${event.pageY - 20}px`);
        })
        .on("mouseout", function(event, d) {
            d3.select(this)
                .transition()
                .duration(200)
                .attr("r", d.depth === 0 ? 8 : 5);

            tooltip.style("display", "none");
        });

    // ==========================
    // LABELS
    // ==========================
    nodes.append("text")
        .attr("dy", "0.31em")
        .attr("x", d => d.x < Math.PI ? 10 : -10)
        .attr("text-anchor", d => d.x < Math.PI ? "start" : "end")
        .attr("transform", d => d.x >= Math.PI ? "rotate(180)" : null)
        .text(d => d.data.name)
        .style("font-size", d => d.depth === 3 ? "11px" : "13px")
        .style("fill", "#334155");
}